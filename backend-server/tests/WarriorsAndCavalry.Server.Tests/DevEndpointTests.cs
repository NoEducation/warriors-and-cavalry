using System.Net;
using System.Net.Http.Json;
using WarriorsAndCavalry.Contracts;
using WarriorsAndCavalry.Contracts.Lobby;

namespace WarriorsAndCavalry.Server.Tests;

/// <summary>The Development-only endpoints that list what the server holds; each module maps its own.</summary>
public sealed class DevEndpointTests(PostgresContainer postgres)
{
    [Fact]
    public async Task DevEndpoints_ListLobbiesAndMatches()
    {
        await using var factory = new ServerFactory(postgres.ConnectionString);
        await using var ann = await TestPlayer.Connect(factory, "Ann");
        await ann.CreateLobby("Evening");
        using var http = factory.CreateClient();

        var lobbies = await http.GetFromJsonAsync<List<LobbyView>>("/dev/lobbies", ContractJson.Options, TestContext.Current.CancellationToken);
        var matches = await http.GetAsync("/dev/matches", TestContext.Current.CancellationToken);

        Assert.Equal("Evening", Assert.Single(lobbies!).Name);
        Assert.Equal(HttpStatusCode.OK, matches.StatusCode);
    }
}
