using Microsoft.AspNetCore.SignalR.Client;
using WarriorsAndCavalry.Contracts.Realtime;

namespace WarriorsAndCavalry.Server.Tests.Realtime;

public sealed class GameHubTests(PostgresContainer postgres)
{
    [Fact]
    public async Task Ping_EchoesAndStampsTime()
    {
        var pong = await PingAsync("hello");

        Assert.Equal("hello", pong.Echo);
        Assert.InRange(pong.ServerTimeUtc, DateTimeOffset.UtcNow.AddMinutes(-1), DateTimeOffset.UtcNow.AddMinutes(1));
    }

    [Fact]
    public async Task Ping_EmptyEcho_ReturnsEmpty()
    {
        var pong = await PingAsync("");

        Assert.Equal("", pong.Echo);
    }

    private async Task<PongResponse> PingAsync(string echo)
    {
        var cancel = TestContext.Current.CancellationToken;
        await using var factory = new ServerFactory(postgres.ConnectionString);
        await using var connection = factory.CreateHubConnection();
        await connection.StartAsync(cancel);
        return await connection.InvokeAsync<PongResponse>("Ping", new PingRequest(echo), cancel);
    }
}
