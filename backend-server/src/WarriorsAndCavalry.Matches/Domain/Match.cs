using System.Text.Json;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Matches.Domain;

/// <summary>
/// One match: its people and computers by slot, its phase, the commands waiting for the next turn, the closed turns and the
/// checksums. Every method takes the match's lock, changes state and <b>returns what has to be sent</b>; the caller
/// sends after the lock is released, so no network wait happens under it.
/// </summary>
internal sealed class Match
{
    private readonly Lock gate = new();
    private readonly MatchOptions options;
    private readonly TimeProvider clock;
    private readonly long createdAt;
    private readonly HashSet<int> ready = [];
    private readonly List<TurnCommand> pending = [];
    private readonly Dictionary<int, int> commandsThisTurn = [];
    private readonly IReadOnlyList<MatchSeat> seats;
    private readonly IReadOnlyList<MatchComputer> computers;
    /// <summary>The slots of the people who left the running match.</summary>
    private readonly HashSet<int> gone = [];
    private readonly List<Turn> history = [];
    private readonly ChecksumJudge judge;
    private long startedAt;
    private int nextTurn;

    /// <summary>
    /// A match waiting for the people in <paramref name="seats"/> to be ready, on the world of <paramref name="seed"/>;
    /// <paramref name="computers"/> are played by every client itself.
    /// </summary>
    public Match(
        Guid id, uint seed, IReadOnlyList<MatchSeat> seats, IReadOnlyList<MatchComputer> computers, MatchOptions options, TimeProvider clock)
    {
        Id = id;
        Seed = seed;
        this.seats = [.. seats.OrderBy(seat => seat.Slot)];
        this.computers = [.. computers.OrderBy(computer => computer.Slot)];
        this.options = options;
        this.clock = clock;
        createdAt = clock.GetTimestamp();
        judge = new ChecksumJudge([.. this.seats.Select(seat => seat.Slot)], options.ChecksumWindowTurns * options.TicksPerTurn);
    }

    public Guid Id { get; }

    public uint Seed { get; }

    /// <summary>Serialises sending this match's turns, so they reach every player in order.</summary>
    public SemaphoreSlim TurnSending { get; } = new(1, 1);

    public MatchPhase Phase
    {
        get { lock (gate) return phase; }
    }

    private MatchPhase phase = MatchPhase.WaitingForReady;

    /// <summary>The ids of the people still in the match, in slot order.</summary>
    public IReadOnlyList<PlayerId> PlayerIds
    {
        get { lock (gate) return [.. Present().Select(seat => seat.Player.Id)]; }
    }

    /// <summary>The ids of the people still in the match but <paramref name="player"/>'s.</summary>
    public IReadOnlyList<PlayerId> Others(PlayerId player) => [.. PlayerIds.Where(id => id != player)];

    /// <summary>The slot <paramref name="player"/> plays, or -1 when they are not in the match.</summary>
    public int SlotOf(PlayerId player) => seats.FirstOrDefault(seat => seat.Player.Id == player)?.Slot ?? -1;

    /// <summary>The <c>MatchStarting</c> message for the player in <paramref name="slot"/>.</summary>
    public MatchStart StartFor(int slot) => new(
        Id,
        Seed,
        [.. seats.Select(seat => new MatchPlayer(seat.Slot, seat.Player.DisplayName, seat.Team))],
        computers,
        slot,
        options.TicksPerTurn,
        options.InputDelayTurns,
        options.ChecksumEveryTurns);

    /// <summary>
    /// Marks <paramref name="slot"/> ready. When every person is, the match runs from now, with turn 0 due at once.
    /// Readiness after the match started changes nothing.
    /// </summary>
    public void Ready(int slot)
    {
        lock (gate)
        {
            if (phase != MatchPhase.WaitingForReady) return;
            ready.Add(slot);
            if (ready.Count < seats.Count) return;
            phase = MatchPhase.Running;
            startedAt = clock.GetTimestamp();
        }
    }

    /// <summary>
    /// Adds <paramref name="command"/> from <paramref name="slot"/> to the next turn, in arrival order; refused unless
    /// running, when too large, or when the slot has already sent the most commands a turn allows.
    /// </summary>
    public OperationError? Submit(int slot, JsonElement command)
    {
        lock (gate)
        {
            if (phase != MatchPhase.Running) return OperationErrors.MatchNotRunning;
            if (command.GetRawText().Length > options.MaxCommandBytes) return OperationErrors.CommandTooLarge;
            var sent = commandsThisTurn.GetValueOrDefault(slot);
            if (sent >= options.MaxCommandsPerTurn) return OperationErrors.TooManyCommands;
            commandsThisTurn[slot] = sent + 1;
            pending.Add(new TurnCommand(slot, command.Clone()));
            return null;
        }
    }

    /// <summary>
    /// Closes every turn due by the time elapsed since the match started (turn k at k turn lengths), in order: the first
    /// carries the waiting commands, any further one is empty. Nothing unless running.
    /// </summary>
    public IReadOnlyList<Turn> CloseDueTurns()
    {
        lock (gate)
        {
            if (phase != MatchPhase.Running) return [];
            var elapsed = clock.GetElapsedTime(startedAt);
            var due = (int)(elapsed.Ticks / options.TurnLength.Ticks) + 1;
            var closed = new List<Turn>();
            while (nextTurn < due)
            {
                var turn = new Turn(Id, nextTurn, [.. pending]);
                pending.Clear();
                commandsThisTurn.Clear();
                history.Add(turn);
                closed.Add(turn);
                nextTurn++;
            }
            return closed;
        }
    }

    /// <summary>
    /// Takes <paramref name="slot"/>'s checksum for <paramref name="tick"/>. Refused unless running or when the tick is
    /// not a checksum tick. The match ends when the players' checksums for the tick differ (the desync notice is
    /// returned), or when an older checksum tick is still missing a report after the window (a player stopped
    /// reporting: a <c>ChecksumStalled</c> abort is returned, with the tick and the silent slots for the log).
    /// </summary>
    public (OperationError? Error, DesyncNotice? Desync, MatchAbortedNotice? Stalled) ReportChecksum(int slot, int tick, uint checksum)
    {
        lock (gate)
        {
            if (phase != MatchPhase.Running || gone.Contains(slot)) return (OperationErrors.MatchNotRunning, null, null);
            if (tick <= 0 || tick % (options.ChecksumEveryTurns * options.TicksPerTurn) != 0) return (OperationErrors.BadChecksumTick, null, null);
            if (judge.Report(slot, tick, checksum) is not { } verdict) return (null, null, null);
            phase = MatchPhase.Ended;
            if (verdict.Differing is { } differing) return (null, new DesyncNotice(Id, tick, differing), null);
            LastStall = verdict;
            return (null, null, new MatchAbortedNotice(Id, StalledReason));
        }
    }

    /// <summary>The abort reason when a player stopped reporting checksums.</summary>
    public const string StalledReason = "ChecksumStalled";

    /// <summary>The stall that ended the match, for the log; null when it did not end that way.</summary>
    public ChecksumVerdict? LastStall { get; private set; }

    /// <summary>
    /// Takes <paramref name="slot"/> out because they left or lost their connection; the notice for the others, or null
    /// when the match had already ended. The match goes on while it runs and players of two teams or more are left, a
    /// person among them: the next turn then carries a <c>resign</c> command for the slot, so its castle goes out at the
    /// same tick in every world. Otherwise the match is over. (The server does not know whose castle has fallen; a match
    /// the rules decide with that command ends in the clients' own worlds.)
    /// </summary>
    public PlayerLeftNotice? Leave(int slot, PlayerLeftReason reason)
    {
        lock (gate)
        {
            if (phase == MatchPhase.Ended || !gone.Add(slot)) return null;
            var people = Present().ToList();
            var teams = people.Select(seat => seat.Team).Concat(computers.Select(computer => computer.Team)).Distinct().Count();
            var over = phase != MatchPhase.Running || people.Count == 0 || teams < 2;
            if (over)
            {
                phase = MatchPhase.Ended;
            }
            else
            {
                judge.Remove(slot);
                pending.Add(new TurnCommand(slot, Resign));
            }
            return new PlayerLeftNotice(Id, slot, reason, over);
        }
    }

    /// <summary>
    /// Ends the match when it has waited for its players longer than the ready timeout; the notice for every player, or
    /// null when it has not.
    /// </summary>
    public MatchAbortedNotice? AbortIfNeverReady()
    {
        lock (gate)
        {
            if (phase != MatchPhase.WaitingForReady) return null;
            if (clock.GetElapsedTime(createdAt) < TimeSpan.FromSeconds(options.ReadyTimeoutSeconds)) return null;
            phase = MatchPhase.Ended;
            return new MatchAbortedNotice(Id, "ReadyTimeout");
        }
    }

    /// <summary>The game's command that gives a slot up; the one command the server writes itself.</summary>
    private static readonly JsonElement Resign = JsonSerializer.SerializeToElement(new { type = "resign" });

    private IEnumerable<MatchSeat> Present() => seats.Where(seat => !gone.Contains(seat.Slot));

    /// <summary>What the dev endpoint shows of the match.</summary>
    public MatchSnapshot Describe()
    {
        lock (gate)
        {
            return new MatchSnapshot(
                Id, Seed, phase.ToString(), [.. seats.Select(seat => seat.Player.DisplayName)], nextTurn, pending.Count,
                judge.LastComparedTick);
        }
    }
}
