namespace WarriorsAndCavalry.Server.Tests.Realtime;

/// <summary>
/// The connection limits <c>Hello</c> enforces. Under <c>TestServer</c> a request has no remote address, so every test
/// connection shares one address unless it sends <c>X-Forwarded-For</c> to a host with forwarded headers enabled.
/// </summary>
public sealed class ConnectionLimitTests(PostgresContainer postgres)
{
    private ServerFactory Server(params (string Key, string Value)[] settings) =>
        new(postgres.ConnectionString, settings: settings.ToDictionary(each => each.Key, each => each.Value));

    [Fact]
    public async Task AThirdConnectionFromOneAddress_IsRefused()
    {
        await using var factory = Server(("Realtime:MaxConnectionsPerIp", "2"));
        await using var ann = await TestPlayer.Connect(factory, "Ann");
        await using var bob = await TestPlayer.Connect(factory, "Bob");

        var refused = await Assert.ThrowsAsync<Refused>(() => TestPlayer.Connect(factory, "Cid"));

        Assert.Equal("TooManyConnections", refused.Code);
    }

    [Fact]
    public async Task ARename_AtTheLimit_IsNotRefused()
    {
        await using var factory = Server(("Realtime:MaxConnectionsPerIp", "2"));
        await using var ann = await TestPlayer.Connect(factory, "Ann");
        await using var bob = await TestPlayer.Connect(factory, "Bob");
        var before = await bob.Hello("Bob");

        var after = await bob.Hello("Robert");

        Assert.Equal(before, after);
    }

    [Fact]
    public async Task AClosedConnection_FreesItsPlace()
    {
        await using var factory = Server(("Realtime:MaxConnectionsPerIp", "2"));
        await using var ann = await TestPlayer.Connect(factory, "Ann");
        var bob = await TestPlayer.Connect(factory, "Bob");
        await bob.DisposeAsync();

        // The server learns of the closed connection a moment after the client stops.
        await using var cid = await Eventually(() => TestPlayer.Connect(factory, "Cid"));
    }

    [Fact]
    public async Task PastTheTotal_IsServerFull()
    {
        await using var factory = Server(("Realtime:MaxConnections", "2"), ("Realtime:MaxConnectionsPerIp", "10"));
        await using var ann = await TestPlayer.Connect(factory, "Ann");
        await using var bob = await TestPlayer.Connect(factory, "Bob");

        var refused = await Assert.ThrowsAsync<Refused>(() => TestPlayer.Connect(factory, "Cid"));

        Assert.Equal("ServerFull", refused.Code);
    }

    [Fact]
    public async Task ForwardedAddresses_AreCountedApart()
    {
        // The same switch the compose file sets as ASPNETCORE_FORWARDEDHEADERS_ENABLED.
        await using var factory = Server(("FORWARDEDHEADERS_ENABLED", "true"), ("Realtime:MaxConnectionsPerIp", "1"));
        await using var ann = await TestPlayer.Connect(factory, "Ann", headers: From("203.0.113.1"));
        await using var bob = await TestPlayer.Connect(factory, "Bob", headers: From("203.0.113.2"));

        var refused = await Assert.ThrowsAsync<Refused>(() => TestPlayer.Connect(factory, "Cid", headers: From("203.0.113.1")));

        Assert.Equal("TooManyConnections", refused.Code);
    }

    private static Dictionary<string, string> From(string address) => new() { ["X-Forwarded-For"] = address };

    private static async Task<T> Eventually<T>(Func<Task<T>> attempt)
    {
        for (var tries = 0; ; tries++)
        {
            try
            {
                return await attempt();
            }
            catch (Refused) when (tries < 50)
            {
                await Task.Delay(100, TestContext.Current.CancellationToken);
            }
        }
    }
}
