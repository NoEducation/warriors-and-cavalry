using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Contracts.Realtime;
using WarriorsAndCavalry.Server.Matches;

namespace WarriorsAndCavalry.Server.Tests.Realtime;

public sealed partial class ProtocolTests(PostgresContainer postgres)
{
    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    [Fact]
    public async Task CallsBeforeHello_AreRefusedWithHelloFirst()
    {
        await using var factory = new ServerFactory(postgres.ConnectionString);
        await using var connection = factory.CreateHubConnection();
        await connection.StartAsync(Cancel);

        var error = await Assert.ThrowsAsync<HubException>(() => connection.InvokeAsync("JoinQuickMatch", Cancel));

        Assert.Contains("HelloFirst", error.Message);
    }

    [Fact]
    public async Task Hello_WithAnotherProtocolVersion_IsRefused()
    {
        await using var factory = new ServerFactory(postgres.ConnectionString);
        await using var connection = factory.CreateHubConnection();
        await connection.StartAsync(Cancel);

        var error = await Assert.ThrowsAsync<HubException>(() =>
            connection.InvokeAsync<HelloResult>("Hello", new ClientHello(ProtocolVersion.Current + 1, "x"), Cancel));

        Assert.Contains($"ProtocolMismatch:{ProtocolVersion.Current}", error.Message);
    }

    [Fact]
    public async Task Hello_GivesEachConnectionItsOwnPlayer()
    {
        await using var factory = new ServerFactory(postgres.ConnectionString);
        await using var a = await TestPlayer.Connect(factory, "A");
        await using var b = await TestPlayer.Connect(factory, "B");

        var idA = await a.Connection.InvokeAsync<HelloResult>("Hello", new ClientHello(ProtocolVersion.Current, "A again"), Cancel);
        var idB = await b.Connection.InvokeAsync<HelloResult>("Hello", new ClientHello(ProtocolVersion.Current, "B"), Cancel);

        Assert.NotEqual(idA.PlayerId, idB.PlayerId);
    }

    [Fact]
    public async Task RefusalCodes_ReachTheClient()
    {
        await using var factory = new ServerFactory(postgres.ConnectionString);
        await using var player = await TestPlayer.Connect(factory, "A");
        var command = JsonDocument.Parse("{}").RootElement;

        var notInMatch = await Assert.ThrowsAsync<HubException>(() =>
            player.Invoke("SubmitCommand", new SubmitCommandRequest(Guid.NewGuid(), command)));
        await player.Invoke("JoinQuickMatch");
        var already = await Assert.ThrowsAsync<HubException>(() => player.Invoke("JoinQuickMatch"));

        Assert.Contains("NotInMatch", notInMatch.Message);
        Assert.Contains("AlreadyInMatch", already.Message);
    }

    [Fact]
    public async Task TickLength_EqualsTheGames()
    {
        await using var factory = new ServerFactory(postgres.ConnectionString);
        var options = factory.Services.GetRequiredService<IOptions<MatchOptions>>().Value;

        var gameTime = File.ReadAllText(Path.Combine(RepositoryRoot(), "game-engine", "src", "sim", "game-time.ts"));
        var ticksPerSecond = int.Parse(TicksPerSecond().Match(gameTime).Groups[1].Value);

        Assert.Equal(1000 / ticksPerSecond, options.TickMilliseconds);
    }

    [GeneratedRegex(@"TICKS_PER_SECOND\s*=\s*(\d+)")]
    private static partial Regex TicksPerSecond();

    private static string RepositoryRoot()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
            if (File.Exists(Path.Combine(dir.FullName, "docs", "multiplayer-protocol.md"))) return dir.FullName;
        throw new DirectoryNotFoundException("repository root not found");
    }
}
