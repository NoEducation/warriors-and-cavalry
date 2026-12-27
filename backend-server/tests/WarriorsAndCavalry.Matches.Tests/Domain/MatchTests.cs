using System.Text.Json;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Matches.Domain;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Matches.Tests.Domain;

public sealed class MatchTests
{
    private readonly TestClock clock = new();
    private readonly MatchOptions options = new() { MaxCommandBytes = 64, MaxCommandsPerTurn = 2 };

    private static JsonElement Command(string json = """{"type":"demolish","objectId":1}""") =>
        JsonDocument.Parse(json).RootElement.Clone();

    private Match NewMatch() => new(
        Guid.NewGuid(), 4711, [Seat("A", 0, 1), Seat("B", 1, 2)], [], options, clock);

    private static MatchSeat Seat(string name, int slot, int team) => new(new Player(PlayerId.New(), name, "dev"), slot, team);

    /// <summary>A running match of <paramref name="seats"/> and <paramref name="computers"/> with turn 0 closed.</summary>
    private Match RunningWith(IReadOnlyList<MatchSeat> seats, params IReadOnlyList<MatchComputer> computers)
    {
        var match = new Match(Guid.NewGuid(), 4711, seats, computers, options, clock);
        foreach (var seat in seats) match.Ready(seat.Slot);
        match.CloseDueTurns();
        return match;
    }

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

        clock.AdvanceMilliseconds(99);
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

        clock.AdvanceMilliseconds(200);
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

        clock.AdvanceMilliseconds(100);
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

        Assert.Equal(new PlayerLeftNotice(match.Id, 1, PlayerLeftReason.Left, true), match.Leave(1, PlayerLeftReason.Left));
        Assert.Null(match.Leave(0, PlayerLeftReason.Disconnected));
        Assert.Equal(MatchPhase.Ended, match.Phase);
        Assert.Empty(match.CloseDueTurns());
    }

    [Fact]
    public void Leave_WithTwoTeamsLeft_PlaysOn_AndTheNextTurnResignsTheSlot()
    {
        var match = RunningWith([Seat("A", 0, 1), Seat("B", 2, 2), Seat("C", 3, 3)]);

        var notice = match.Leave(2, PlayerLeftReason.Disconnected);
        clock.AdvanceMilliseconds(100);
        var turn = Assert.Single(match.CloseDueTurns());

        Assert.Equal(new PlayerLeftNotice(match.Id, 2, PlayerLeftReason.Disconnected, false), notice);
        var resigned = Assert.Single(turn.Commands);
        Assert.Equal((2, """{"type":"resign"}"""), (resigned.Slot, resigned.Command.GetRawText()));
        Assert.Equal(2, match.PlayerIds.Count);
        Assert.Equal(OperationErrors.MatchNotRunning, match.ReportChecksum(2, 20, 7).Error);
        Assert.Null(match.ReportChecksum(0, 20, 7).Desync);
        Assert.NotNull(match.ReportChecksum(3, 20, 8).Desync);
    }

    [Fact]
    public void Leave_AgainstAComputer_PlaysOn_UntilNobodyIsLeft()
    {
        var match = RunningWith([Seat("A", 0, 1), Seat("B", 1, 1)], new MatchComputer(2, ComputerLevel.Hard, 2));

        Assert.False(match.Leave(0, PlayerLeftReason.Left)!.Over);
        Assert.True(match.Leave(1, PlayerLeftReason.Left)!.Over);
        Assert.Equal(MatchPhase.Ended, match.Phase);
    }

    [Fact]
    public void Leave_WithOneTeamLeft_OrBeforeItRuns_EndsTheMatch()
    {
        var allies = RunningWith([Seat("A", 0, 1), Seat("B", 1, 1), Seat("C", 2, 2)]);
        var waiting = new Match(Guid.NewGuid(), 1, [Seat("A", 0, 1), Seat("B", 1, 2), Seat("C", 2, 3)], [], options, clock);

        Assert.True(allies.Leave(2, PlayerLeftReason.Left)!.Over);
        Assert.True(waiting.Leave(2, PlayerLeftReason.Left)!.Over);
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
        Assert.Equal([new MatchPlayer(0, "A", 1), new MatchPlayer(1, "B", 2)], start.Players);
        Assert.Equal((1, 2, 20), (start.TicksPerTurn, start.InputDelayTurns, start.ChecksumEveryTurns));
    }
}
