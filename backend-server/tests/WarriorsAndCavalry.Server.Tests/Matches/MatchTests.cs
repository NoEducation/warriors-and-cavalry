using System.Text.Json;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Server.Matches;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Server.Tests.Matches;

public sealed class MatchTests
{
    private readonly TestClock clock = new();
    private readonly MatchOptions options = new() { MaxCommandBytes = 64, MaxCommandsPerTurn = 2 };

    private static JsonElement Command(string json = """{"type":"demolish","objectId":1}""") =>
        JsonDocument.Parse(json).RootElement.Clone();

    private Match NewMatch() => new(
        Guid.NewGuid(), 4711, [new Player(PlayerId.New(), "A", "dev"), new Player(PlayerId.New(), "B", "dev")], options, clock);

    private Match Running()
    {
        var match = NewMatch();
        match.Ready(0);
        match.Ready(1);
        return match;
    }

    [Fact]
    public void Ready_RunsOnlyWhenEverySlotIs_WithTurnZeroDueAtOnce()
    {
        var match = NewMatch();

        match.Ready(0);
        Assert.Equal(MatchPhase.WaitingForReady, match.Phase);
        Assert.Empty(match.CloseDueTurns());

        match.Ready(1);
        Assert.Equal(MatchPhase.Running, match.Phase);
        Assert.Equal([0], match.CloseDueTurns().Select(turn => turn.Number));
        Assert.Empty(match.CloseDueTurns());
    }

    [Fact]
    public void CloseDueTurns_ClosesOneTurnPerTurnLength()
    {
        var match = Running();
        match.CloseDueTurns();

        clock.AdvanceMilliseconds(199);
        Assert.Empty(match.CloseDueTurns());
        clock.AdvanceMilliseconds(1);
        Assert.Equal([1], match.CloseDueTurns().Select(turn => turn.Number));
    }

    [Fact]
    public void CloseDueTurns_AfterALateBeat_ClosesTwo_TheCommandsInTheFirst()
    {
        var match = Running();
        match.CloseDueTurns();
        match.Submit(1, Command());
        match.Submit(0, Command("""{"type":"demolish","objectId":2}"""));

        clock.AdvanceMilliseconds(400);
        var turns = match.CloseDueTurns();

        Assert.Equal([1, 2], turns.Select(turn => turn.Number));
        Assert.Equal([1, 0], turns[0].Commands.Select(command => command.Slot));
        Assert.Empty(turns[1].Commands);
    }

    [Fact]
    public void Submit_IsRefusedUnlessRunning()
    {
        var match = NewMatch();

        Assert.Equal(OperationErrors.MatchNotRunning, match.Submit(0, Command()));
    }

    [Fact]
    public void Submit_RefusesTooLargeCommands()
    {
        var match = Running();

        Assert.Equal(OperationErrors.CommandTooLarge, match.Submit(0, Command($$"""{"type":"x","pad":"{{new string('a', 64)}}"}""")));
    }

    [Fact]
    public void Submit_RefusesTooManyCommandsInOneTurn_CountingAgainAfterItCloses()
    {
        var match = Running();
        match.CloseDueTurns();

        Assert.Null(match.Submit(0, Command()));
        Assert.Null(match.Submit(0, Command()));
        Assert.Equal(OperationErrors.TooManyCommands, match.Submit(0, Command()));
        Assert.Null(match.Submit(1, Command()));

        clock.AdvanceMilliseconds(200);
        match.CloseDueTurns();
        Assert.Null(match.Submit(0, Command()));
    }

    [Fact]
    public void ReportChecksum_EqualReports_KeepTheMatchRunning()
    {
        var match = Running();

        Assert.Equal((null, null, null), match.ReportChecksum(0, 20, 7));
        Assert.Equal((null, null, null), match.ReportChecksum(1, 20, 7));
        Assert.Equal(MatchPhase.Running, match.Phase);
        Assert.Equal(20, match.Describe().LastComparedTick);
    }

    [Fact]
    public void ReportChecksum_DifferentReports_EndTheMatchWithADesync()
    {
        var match = Running();

        match.ReportChecksum(1, 40, 9);
        var (refusal, desync, _) = match.ReportChecksum(0, 40, 7);

        Assert.Null(refusal);
        Assert.NotNull(desync);
        Assert.Equal(40, desync.Tick);
        Assert.Equal([new SlotChecksum(0, 7), new SlotChecksum(1, 9)], desync.Checksums);
        Assert.Equal(MatchPhase.Ended, match.Phase);
    }

    [Fact]
    public void ReportChecksum_SilentPlayer_EndsTheMatchWithChecksumStalled()
    {
        var match = Running();
        MatchAbortedNotice? stalled = null;

        for (var tick = 20; tick <= 640 && stalled is null; tick += 20)
            (_, _, stalled) = match.ReportChecksum(0, tick, 7);

        Assert.NotNull(stalled);
        Assert.Equal(new MatchAbortedNotice(match.Id, "ChecksumStalled"), stalled);
        Assert.Equal(MatchPhase.Ended, match.Phase);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(19)]
    [InlineData(-20)]
    public void ReportChecksum_RefusesTicksThatAreNotChecksumTicks(int tick)
    {
        var match = Running();

        Assert.Equal(OperationErrors.BadChecksumTick, match.ReportChecksum(0, tick, 7).Error);
    }

    [Fact]
    public void Leave_EndsTheMatchOnce()
    {
        var match = Running();

        Assert.Equal(new PlayerLeftNotice(match.Id, 1, PlayerLeftReason.Left), match.Leave(1, PlayerLeftReason.Left));
        Assert.Null(match.Leave(0, PlayerLeftReason.Disconnected));
        Assert.Equal(MatchPhase.Ended, match.Phase);
        Assert.Empty(match.CloseDueTurns());
    }

    [Fact]
    public void AbortIfNeverReady_AbortsAfterTheReadyTimeout_OnlyWhileWaiting()
    {
        var waiting = NewMatch();
        var running = Running();

        clock.Advance(TimeSpan.FromSeconds(59));
        Assert.Null(waiting.AbortIfNeverReady());
        clock.Advance(TimeSpan.FromSeconds(1));

        Assert.Equal(new MatchAbortedNotice(waiting.Id, "ReadyTimeout"), waiting.AbortIfNeverReady());
        Assert.Equal(MatchPhase.Ended, waiting.Phase);
        Assert.Null(running.AbortIfNeverReady());
    }

    [Fact]
    public void StartFor_TellsEachPlayerTheirSlotAndTheLockstepNumbers()
    {
        var match = NewMatch();

        var start = match.StartFor(1);

        Assert.Equal(1, start.YourSlot);
        Assert.Equal(4711u, start.Seed);
        Assert.Equal([new MatchPlayer(0, "A"), new MatchPlayer(1, "B")], start.Players);
        Assert.Equal((2, 2, 10), (start.TicksPerTurn, start.InputDelayTurns, start.ChecksumEveryTurns));
    }
}
