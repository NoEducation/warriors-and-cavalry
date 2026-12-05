using Microsoft.AspNetCore.SignalR;
using WarriorsAndCavalry.Contracts.Lobby;

namespace WarriorsAndCavalry.Server.Tests.Lobby;

/// <summary>Players find each other through the lobby over real hub connections.</summary>
public sealed class LobbyHubTests(PostgresContainer postgres) : IAsyncDisposable
{
    private readonly TestClock clock = new();
    private ServerFactory? factory;

    private ServerFactory Factory => factory ??= new ServerFactory(postgres.ConnectionString, clock);

    public async ValueTask DisposeAsync()
    {
        if (factory is not null) await factory.DisposeAsync();
    }

    [Fact]
    public async Task ACreatedLobby_IsListed_AndSentToEveryBrowser()
    {
        await using var browser = await TestPlayer.Connect(Factory, "Browser");
        await using var host = await TestPlayer.Connect(Factory, "Ann");
        Assert.Empty(await browser.ListLobbies());

        var lobby = await host.CreateLobby("Evening", 99);

        var pushed = Assert.Single(await browser.NextList());
        Assert.Equal((lobby.LobbyId, "Evening", "Ann", 1, 2), (pushed.LobbyId, pushed.Name, pushed.HostName, pushed.Players, pushed.Capacity));
        Assert.Equal(lobby.LobbyId, Assert.Single(await browser.ListLobbies()).LobbyId);
    }

    [Fact]
    public async Task Joining_TellsTheHost_AndTheBrowsers()
    {
        await using var browser = await TestPlayer.Connect(Factory, "Browser");
        await using var host = await TestPlayer.Connect(Factory, "Ann");
        await using var guest = await TestPlayer.Connect(Factory, "Bob");
        await browser.ListLobbies();
        var lobby = await host.CreateLobby();
        await browser.NextList();

        var joined = await guest.JoinLobby(lobby.LobbyId);

        var update = await host.NextLobbyUpdate();
        Assert.Equal(["Ann", "Bob"], update.Members.Select(member => member.DisplayName));
        Assert.Equal([0, 1], joined.Members.Select(member => member.Slot));
        Assert.Equal(2, Assert.Single(await browser.NextList()).Players);
    }

    [Fact]
    public async Task AFullLobby_AndAnotherBuild_AreRefused()
    {
        await using var host = await TestPlayer.Connect(Factory, "Ann");
        await using var guest = await TestPlayer.Connect(Factory, "Bob");
        await using var late = await TestPlayer.Connect(Factory, "Cid");
        await using var stranger = await TestPlayer.Connect(Factory, "Dee", build: "other");
        var lobby = await host.CreateLobby();
        await guest.JoinLobby(lobby.LobbyId);

        var full = await Assert.ThrowsAsync<HubException>(() => late.JoinLobby(lobby.LobbyId));
        var mismatch = await Assert.ThrowsAsync<HubException>(() => stranger.JoinLobby(lobby.LobbyId));
        var gone = await Assert.ThrowsAsync<HubException>(() => late.JoinLobby(Guid.NewGuid()));

        Assert.Contains("LobbyFull", full.Message);
        Assert.Contains("BuildMismatch", mismatch.Message);
        Assert.Contains("LobbyGone", gone.Message);
    }

    [Fact]
    public async Task OnlyTheHost_StartsAFullLobby()
    {
        await using var host = await TestPlayer.Connect(Factory, "Ann");
        await using var guest = await TestPlayer.Connect(Factory, "Bob");
        var lobby = await host.CreateLobby();

        var early = await Assert.ThrowsAsync<HubException>(() => host.Invoke("StartMatch"));
        await guest.JoinLobby(lobby.LobbyId);
        var notHost = await Assert.ThrowsAsync<HubException>(() => guest.Invoke("StartMatch"));
        await host.Invoke("StartMatch");

        Assert.Contains("NotEnoughPlayers", early.Message);
        Assert.Contains("NotHost", notHost.Message);
        Assert.Equal((await host.NextStart()).MatchId, (await guest.NextStart()).MatchId);
        var inMatch = await Assert.ThrowsAsync<HubException>(() => host.CreateLobby());
        Assert.Contains("AlreadyInMatch", inMatch.Message);
    }

    [Fact]
    public async Task TheHostLeaving_ClosesTheLobby_ForTheGuest()
    {
        await using var host = await TestPlayer.Connect(Factory, "Ann");
        await using var guest = await TestPlayer.Connect(Factory, "Bob");
        var lobby = await host.CreateLobby();
        await guest.JoinLobby(lobby.LobbyId);

        await host.Invoke("LeaveLobby");

        var closed = await guest.NextLobbyClosed();
        Assert.Equal((lobby.LobbyId, LobbyClosedReason.HostLeft), (closed.LobbyId, closed.Reason));
        Assert.Empty(await guest.ListLobbies());
    }

    [Fact]
    public async Task AGuestDisconnecting_LeavesTheLobby()
    {
        await using var host = await TestPlayer.Connect(Factory, "Ann");
        var guest = await TestPlayer.Connect(Factory, "Bob");
        var lobby = await host.CreateLobby();
        await guest.JoinLobby(lobby.LobbyId);
        await host.NextLobbyUpdate();

        await guest.DisposeAsync();

        var update = await host.NextLobbyUpdate();
        Assert.Equal(["Ann"], update.Members.Select(member => member.DisplayName));
    }

    [Fact]
    public async Task AHelloLater_RenamesThePlayer_InTheLobby()
    {
        await using var host = await TestPlayer.Connect(Factory, "Tab A");
        await host.Invoke("Hello", new WarriorsAndCavalry.Contracts.Realtime.ClientHello(
            WarriorsAndCavalry.Contracts.Realtime.ProtocolVersion.Current, "dev", "Ann"));

        var lobby = await host.CreateLobby();

        Assert.Equal(("Ann's game", "Ann"), (lobby.Name, Assert.Single(lobby.Members).DisplayName));
    }
}
