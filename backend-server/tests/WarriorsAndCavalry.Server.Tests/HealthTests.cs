using System.Net;

namespace WarriorsAndCavalry.Server.Tests;

public sealed class HealthTests(PostgresContainer postgres)
{
    [Fact]
    public async Task Health_IsHealthy_WhenPostgresIsUp()
    {
        await using var factory = new ServerFactory(postgres.ConnectionString);

        var response = await factory.CreateClient().GetAsync("/health", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Health_IsUnhealthy_WhenPostgresIsDown()
    {
        await using var factory = new ServerFactory(ServerFactory.Unreachable);

        var response = await factory.CreateClient().GetAsync("/health", TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
    }
}
