using Microsoft.Extensions.DependencyInjection;
using WarriorsAndCavalry.Lobby.Application;

namespace WarriorsAndCavalry.Server.Tests.Lobby;

/// <summary>Drain mode before an update: no new lobbies, joins or matches, while running matches play on.</summary>
public sealed class DrainTests(PostgresContainer postgres) : IAsyncDisposable
{
    private readonly TestClock clock = new();
    private ServerFactory? factory;

    private ServerFactory Factory => factory ??= new ServerFactory(postgres.ConnectionString, clock);

    private ILobbyService Lobbies => Factory.Services.GetRequiredService<ILobbyService>();

    public async ValueTask DisposeAsync()
    {
        if (factory is not null) await factory.DisposeAsync();
    }

    [Fact]
    public async Task WhileDraining_CreateJoinAndStart_AreRefused()
    {
        await using var ann = await TestPlayer.Connect(Factory, "Ann");
        await using var bob = await TestPlayer.Connect(Factory, "Bob");
        await using var cid = await TestPlayer.Connect(Factory, "Cid");
        await using var dan = await TestPlayer.Connect(Factory, "Dan");
        await using var eve = await TestPlayer.Connect(Factory, "Eve");
        var full = await ann.CreateLobby();
        await bob.JoinLobby(full.LobbyId);
        var open = await dan.CreateLobby();

        Lobbies.Drain();

        Assert.Equal("ServerDraining", (await Assert.ThrowsAsync<Refused>(() => cid.CreateLobby())).Code);
        Assert.Equal("ServerDraining", (await Assert.ThrowsAsync<Refused>(() => ann.Invoke("StartMatch"))).Code);
        Assert.Equal("ServerDraining", (await Assert.ThrowsAsync<Refused>(() => eve.JoinLobby(open.LobbyId))).Code);
    }

    [Fact]
    public async Task ARunningMatch_PlaysOnWhileDraining()
    {
        await using var ann = await TestPlayer.Connect(Factory, "Ann");
        await using var bob = await TestPlayer.Connect(Factory, "Bob");
        var lobby = await ann.CreateLobby();
        await bob.JoinLobby(lobby.LobbyId);
        await ann.Invoke("StartMatch");
        await ann.NextStart();
        await bob.NextStart();
        await ann.Ready();
        await bob.Ready();
        Assert.Equal(0, (await ann.NextTurn()).Number);
        Assert.Equal(0, (await bob.NextTurn()).Number);

        Lobbies.Drain();
        clock.AdvanceMilliseconds(100);
        await Factory.CloseDueTurns();

        Assert.Equal(1, (await ann.NextTurn()).Number);
        Assert.Equal(1, (await bob.NextTurn()).Number);
    }

    [Fact]
    public async Task Resume_TakesLobbiesAgain()
    {
        await using var ann = await TestPlayer.Connect(Factory, "Ann");

        Lobbies.Drain();
        Lobbies.Resume();

        Assert.False(Lobbies.Draining);
        await ann.CreateLobby();
    }
}
