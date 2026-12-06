using System.Text.Json;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Matches.Domain;

/// <summary>
/// One match: its players by slot, its phase, the commands waiting for the next turn, the closed turns and the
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
    private readonly int[] commandsThisTurn;
    private readonly List<Turn> history = [];
    private readonly ChecksumJudge judge;
    private long startedAt;
    private int nextTurn;

    /// <summary>A match waiting for <paramref name="playersBySlot"/> to be ready, on the world of <paramref name="seed"/>.</summary>
    public Match(Guid id, uint seed, IReadOnlyList<Player> playersBySlot, MatchOptions options, TimeProvider clock)
    {
        Id = id;
        Seed = seed;
        PlayersBySlot = playersBySlot;
        this.options = options;
        this.clock = clock;
        createdAt = clock.GetTimestamp();
        commandsThisTurn = new int[playersBySlot.Count];
        judge = new ChecksumJudge(playersBySlot.Count, options.ChecksumWindowTurns * options.TicksPerTurn);
    }

    public Guid Id { get; }

    public uint Seed { get; }

    public IReadOnlyList<Player> PlayersBySlot { get; }

    /// <summary>Serialises sending this match's turns, so they reach every player in order.</summary>
    public SemaphoreSlim TurnSending { get; } = new(1, 1);

    public MatchPhase Phase
    {
        get { lock (gate) return phase; }
    }

    private MatchPhase phase = MatchPhase.WaitingForReady;

    /// <summary>Every player's id, in slot order.</summary>
    public IReadOnlyList<PlayerId> PlayerIds => [.. PlayersBySlot.Select(player => player.Id)];

    /// <summary>Every player's id but <paramref name="player"/>'s.</summary>
    public IReadOnlyList<PlayerId> Others(PlayerId player) => [.. PlayerIds.Where(id => id != player)];

    /// <summary>The slot <paramref name="player"/> plays, or -1 when they are not in the match.</summary>
    public int SlotOf(PlayerId player)
    {
        for (var slot = 0; slot < PlayersBySlot.Count; slot++)
            if (PlayersBySlot[slot].Id == player) return slot;
        return -1;
    }

    /// <summary>The <c>MatchStarting</c> message for the player in <paramref name="slot"/>.</summary>
    public MatchStart StartFor(int slot) => new(
        Id,
        Seed,
        [.. PlayersBySlot.Select((player, i) => new MatchPlayer(i, player.DisplayName))],
        slot,
        options.TicksPerTurn,
        options.InputDelayTurns,
        options.ChecksumEveryTurns);

    /// <summary>
    /// Marks <paramref name="slot"/> ready. When every slot is, the match runs from now, with turn 0 due at once.
    /// Readiness after the match started changes nothing.
    /// </summary>
    public void Ready(int slot)
    {
        lock (gate)
        {
            if (phase != MatchPhase.WaitingForReady) return;
            ready.Add(slot);
            if (ready.Count < PlayersBySlot.Count) return;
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
            if (commandsThisTurn[slot] >= options.MaxCommandsPerTurn) return OperationErrors.TooManyCommands;
            commandsThisTurn[slot]++;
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
                Array.Clear(commandsThisTurn);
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
            if (phase != MatchPhase.Running) return (OperationErrors.MatchNotRunning, null, null);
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
    /// Ends the match because <paramref name="slot"/> left or lost their connection; the notice for the others, or null
    /// when the match had already ended.
    /// </summary>
    public PlayerLeftNotice? Leave(int slot, PlayerLeftReason reason)
    {
        lock (gate)
        {
            if (phase == MatchPhase.Ended) return null;
            phase = MatchPhase.Ended;
            return new PlayerLeftNotice(Id, slot, reason);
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

    /// <summary>What the dev endpoint shows of the match.</summary>
    public MatchSnapshot Describe()
    {
        lock (gate)
        {
            return new MatchSnapshot(
                Id, Seed, phase.ToString(), [.. PlayersBySlot.Select(player => player.DisplayName)], nextTurn, pending.Count,
                judge.LastComparedTick);
        }
    }
}
