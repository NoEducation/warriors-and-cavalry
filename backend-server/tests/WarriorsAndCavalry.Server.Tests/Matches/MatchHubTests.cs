using WarriorsAndCavalry.Contracts.Matches;

namespace WarriorsAndCavalry.Server.Tests.Matches;

/// <summary>Two real hub connections play a match made in a lobby, against a server whose clock the test moves.</summary>
public sealed class MatchHubTests(PostgresContainer postgres) : IAsyncDisposable
{
    private readonly TestClock clock = new();
    private ServerFactory? factory;

    private ServerFactory Factory => factory ??= new ServerFactory(postgres.ConnectionString, clock);

    public async ValueTask DisposeAsync()
    {
        if (factory is not null) await factory.DisposeAsync();
    }

    /// <summary>Two players whose lobby started, each told their start; neither ready yet.</summary>
    private async Task<(TestPlayer A, TestPlayer B)> Paired()
    {
        var a = await TestPlayer.Connect(Factory, "Tab A");
        var b = await TestPlayer.Connect(Factory, "Tab B");
        await StartLobby(a, b);
        await a.NextStart();
        await b.NextStart();
        return (a, b);
    }

    /// <summary>Two paired players who are both ready and have received turn 0.</summary>
    private async Task<(TestPlayer A, TestPlayer B)> Running()
    {
        var (a, b) = await Paired();
        await a.Ready();
        await b.Ready();
        Assert.Equal(0, (await a.NextTurn()).Number);
        Assert.Equal(0, (await b.NextTurn()).Number);
        return (a, b);
    }

    private async Task NextBeat()
    {
        clock.AdvanceMilliseconds(100);
        await Factory.CloseDueTurns();
    }

    /// <summary>A creates a lobby on seed 4711, B joins it, A starts it.</summary>
    private static async Task StartLobby(TestPlayer a, TestPlayer b)
    {
        var lobby = await a.CreateLobby("Evening", 4711);
        await b.JoinLobby(lobby.LobbyId);
        await a.Invoke("StartMatch");
    }

    [Fact]
    public async Task StartedLobby_MakesAMatch_OnItsSeed_InSlotsZeroAndOne()
    {
        var a = await TestPlayer.Connect(Factory, "Tab A");
        var b = await TestPlayer.Connect(Factory, "Tab B");
        await StartLobby(a, b);

        var startA = await a.NextStart();
        var startB = await b.NextStart();

        Assert.Equal(startA.MatchId, startB.MatchId);
        Assert.Equal((4711u, 4711u), (startA.Seed, startB.Seed));
        Assert.Equal((0, 1), (startA.YourSlot, startB.YourSlot));
        Assert.Equal([new MatchPlayer(0, "Tab A", 1), new MatchPlayer(1, "Tab B", 2)], startB.Players);
        Assert.Equal((1, 2, 20), (startA.TicksPerTurn, startA.InputDelayTurns, startA.ChecksumEveryTurns));
    }

    [Fact]
    public async Task Turns_ReachBothPlayers_InOrder_AndEmptyTurnsKeepComing()
    {
        var (a, b) = await Running();

        await NextBeat();
        clock.AdvanceMilliseconds(400);
        await Factory.CloseDueTurns();

        foreach (var player in new[] { a, b })
        {
            for (var number = 1; number <= 3; number++)
            {
                var turn = await player.NextTurn();
                Assert.Equal(number, turn.Number);
                Assert.Empty(turn.Commands);
            }
        }
    }

    [Fact]
    public async Task Command_AppearsInTheSameTurnAtBoth_StampedWithItsSendersSlot()
    {
        var (a, b) = await Running();

        await b.Submit("""{"type":"placeBuilding","kind":3,"tx":10,"ty":12}""");
        await a.Submit("""{"type":"demolish","objectId":5}""");
        await NextBeat();

        var atA = await a.NextTurn();
        var atB = await b.NextTurn();
        Assert.Equal(1, atA.Number);
        Assert.Equal(1, atB.Number);
        Assert.Equal([1, 0], atA.Commands.Select(command => command.Slot));
        Assert.Equal(atA.Commands.Select(command => command.Command.GetRawText()), atB.Commands.Select(command => command.Command.GetRawText()));
        Assert.Equal("""{"type":"placeBuilding","kind":3,"tx":10,"ty":12}""", atB.Commands[0].Command.GetRawText());
    }

    [Fact]
    public async Task EqualChecksums_KeepTheMatchRunning()
    {
        var (a, b) = await Running();

        await a.ReportChecksum(20, 123);
        await b.ReportChecksum(20, 123);
        await NextBeat();

        Assert.Equal(1, (await a.NextTurn()).Number);
        Assert.False(a.HasDesync);
        Assert.False(b.HasDesync);
    }

    [Fact]
    public async Task DifferentChecksums_SendDesyncedToBoth()
    {
        var (a, b) = await Running();

        await a.ReportChecksum(20, 123);
        await b.ReportChecksum(20, 124);

        var atA = await a.NextDesync();
        var atB = await b.NextDesync();
        Assert.Equal(20, atA.Tick);
        Assert.Equal([new SlotChecksum(0, 123), new SlotChecksum(1, 124)], atB.Checksums);
    }

    [Fact]
    public async Task SilentPlayer_IsAbortedForBoth_WithChecksumStalled()
    {
        var (a, b) = await Running();

        for (var tick = 20; tick <= 640; tick += 20) await a.ReportChecksum(tick, 123);

        Assert.Equal("ChecksumStalled", (await a.NextAbort()).Reason);
        Assert.Equal("ChecksumStalled", (await b.NextAbort()).Reason);
    }

    [Fact]
    public async Task Disconnect_MidMatch_TellsTheOtherPlayer()
    {
        var (a, b) = await Running();

        await a.DisposeAsync();

        Assert.Equal(new PlayerLeftNotice(b.MatchId, 0, PlayerLeftReason.Disconnected, true), await b.NextLeft());
    }

    [Fact]
    public async Task LeaveMatch_TellsTheOtherPlayer()
    {
        var (a, b) = await Running();

        await b.Invoke("LeaveMatch", new LeaveMatchRequest(b.MatchId));

        Assert.Equal(new PlayerLeftNotice(a.MatchId, 1, PlayerLeftReason.Left, true), await a.NextLeft());
    }

    [Fact]
    public async Task ThreePlayers_OneLeaves_TheOthersPlayOn_AndTheLeaverMayPlayAgain()
    {
        var a = await TestPlayer.Connect(Factory, "Tab A");
        var b = await TestPlayer.Connect(Factory, "Tab B");
        var c = await TestPlayer.Connect(Factory, "Tab C");
        TestPlayer[] all = [a, b, c];
        var lobby = await a.CreateLobby();
        await b.JoinLobby(lobby.LobbyId);
        await c.JoinLobby(lobby.LobbyId);
        await a.Invoke("StartMatch");
        foreach (var player in all) await player.NextStart();
        foreach (var player in all) await player.Ready();
        foreach (var player in all) await player.NextTurn();

        await b.Invoke("LeaveMatch", new LeaveMatchRequest(b.MatchId));
        await NextBeat();

        foreach (var player in new[] { a, c })
        {
            Assert.Equal(new PlayerLeftNotice(a.MatchId, 1, PlayerLeftReason.Left, false), await player.NextLeft());
            var resigned = Assert.Single((await player.NextTurn()).Commands);
            Assert.Equal((1, """{"type":"resign"}"""), (resigned.Slot, resigned.Command.GetRawText()));
        }
        await c.Submit("""{"type":"demolish","objectId":5}""");
        await NextBeat();
        Assert.Equal(2, Assert.Single((await a.NextTurn()).Commands).Slot);
        Assert.Equal("Tab B", Assert.Single((await b.CreateLobby()).Members).DisplayName);
    }

    [Fact]
    public async Task NeverReady_AbortsTheMatchAfterTheTimeout()
    {
        var (a, b) = await Paired();
        await a.Ready();

        clock.Advance(TimeSpan.FromSeconds(60));
        await Factory.CloseDueTurns();

        Assert.Equal("ReadyTimeout", (await a.NextAbort()).Reason);
        Assert.Equal("ReadyTimeout", (await b.NextAbort()).Reason);
    }
}
