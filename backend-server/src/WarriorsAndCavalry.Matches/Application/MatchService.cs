using System.Text.Json;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Matches.Domain;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Matches.Application;

/// <summary>Finds the match a call is about, calls it, and sends what it returns once its lock is released.</summary>
internal sealed class MatchService(
    MatchRegistry registry,
    IMatchNotifier notifier,
    IOptions<MatchOptions> options,
    TimeProvider clock,
    ILogger<MatchService> log) : IMatchService
{
    public async Task<Guid> Create(uint seed, IReadOnlyList<MatchSeat> seats, IReadOnlyList<MatchComputer> computers)
    {
        var match = new Match(Guid.NewGuid(), seed, seats, computers, options.Value, clock);
        registry.Add(match);
        log.LogInformation("Match {MatchId} created on seed {Seed} for {Players} and {Computers} computers", match.Id, seed,
            string.Join(", ", seats.Select(seat => seat.Player.DisplayName)), computers.Count);
        await Task.WhenAll(seats.Select(seat => notifier.MatchStarting(seat.Player.Id, match.StartFor(seat.Slot))));
        return match.Id;
    }

    public bool IsPlaying(PlayerId player) => registry.FindByPlayer(player) is not null;

    public async Task<OperationResult> Ready(PlayerId player, Guid matchId)
    {
        if (registry.Find(player, matchId) is not { } match) return OperationErrors.NotInMatch;
        match.Ready(match.SlotOf(player));
        if (match.Phase == MatchPhase.Running) await SendDueTurns(match);
        return OperationResult.Ok();
    }

    public OperationResult Submit(PlayerId player, Guid matchId, JsonElement command) =>
        registry.Find(player, matchId) is { } match ? ToResult(match.Submit(match.SlotOf(player), command)) : OperationErrors.NotInMatch;

    public async Task<OperationResult> ReportChecksum(PlayerId player, Guid matchId, int tick, uint checksum)
    {
        if (registry.Find(player, matchId) is not { } match) return OperationErrors.NotInMatch;
        var (error, desync, stalled) = match.ReportChecksum(match.SlotOf(player), tick, checksum);
        if (stalled is not null)
        {
            log.LogWarning("Match {MatchId} stalled at tick {Tick}: no report from slots {Slots}", match.Id,
                match.LastStall?.StalledTick, string.Join(", ", match.LastStall?.MissingSlots ?? []));
            registry.Remove(match);
            await notifier.MatchAborted(match.PlayerIds, stalled);
            return OperationResult.Ok();
        }
        if (desync is null) return ToResult(error);
        log.LogWarning("Match {MatchId} desynced at tick {Tick}: {Checksums}", match.Id, tick,
            string.Join(", ", desync.Checksums.Select(each => $"slot {each.Slot} = {each.Checksum}")));
        registry.Remove(match);
        await notifier.Desynced(match.PlayerIds, desync);
        return OperationResult.Ok();
    }

    public Task Leave(PlayerId player, Guid matchId) =>
        registry.Find(player, matchId) is { } match ? TakeOut(match, player, PlayerLeftReason.Left) : Task.CompletedTask;

    public Task PlayerGone(PlayerId player, PlayerLeftReason reason) =>
        registry.FindByPlayer(player) is { } match ? TakeOut(match, player, reason) : Task.CompletedTask;

    public async Task CloseDueTurns()
    {
        var sends = new List<Task>();
        foreach (var match in registry.All)
        {
            if (match.AbortIfNeverReady() is { } aborted)
            {
                log.LogInformation("Match {MatchId} aborted: {Reason}", match.Id, aborted.Reason);
                registry.Remove(match);
                sends.Add(notifier.MatchAborted(match.PlayerIds, aborted));
            }
            else if (match.Phase == MatchPhase.Running)
            {
                sends.Add(SendDueTurns(match));
            }
        }
        await Task.WhenAll(sends);
    }

    public IReadOnlyList<MatchSnapshot> Describe() => [.. registry.All.Select(match => match.Describe())];

    /// <summary>A domain answer as a result: the shared success for null, so an accepted command allocates nothing.</summary>
    private static OperationResult ToResult(OperationError? error) => error is null ? OperationResult.Ok() : error;

    /// <summary>Takes <paramref name="player"/> out of <paramref name="match"/>, which may end it, and tells the others.</summary>
    private async Task TakeOut(Match match, PlayerId player, PlayerLeftReason reason)
    {
        registry.Forget(player, match);
        if (match.Leave(match.SlotOf(player), reason) is not { } notice) return;
        if (notice.Over) registry.Remove(match);
        log.LogInformation("Match {MatchId}: slot {Slot} {Reason}, {Then}", match.Id, notice.Slot, reason,
            notice.Over ? "which ends it" : "the others play on");
        await notifier.PlayerLeft(match.Others(player), notice);
    }

    /// <summary>
    /// Closes <paramref name="match"/>'s due turns and sends them, one sender at a time per match, so the turns reach
    /// each player in order even when the clock's beat and a ready call close turns at once.
    /// </summary>
    private async Task SendDueTurns(Match match)
    {
        await match.TurnSending.WaitAsync();
        try
        {
            foreach (var turn in match.CloseDueTurns())
            {
                log.LogDebug("Match {MatchId} turn {Number}: {Commands} commands", match.Id, turn.Number, turn.Commands.Count);
                await notifier.TurnClosed(match.PlayerIds, turn);
            }
        }
        finally
        {
            match.TurnSending.Release();
        }
    }
}
