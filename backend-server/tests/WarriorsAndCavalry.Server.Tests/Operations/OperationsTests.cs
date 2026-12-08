using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using WarriorsAndCavalry.Lobby.Application;

namespace WarriorsAndCavalry.Server.Tests.Operations;

/// <summary>
/// The operations endpoints, answered only on <c>Operations:Port</c>. A <c>TestServer</c> request has local port 0, so
/// <c>Operations:Port=0</c> makes test requests count as the operations port and the default (8081) makes them public.
/// </summary>
public sealed class OperationsTests(PostgresContainer postgres) : IAsyncDisposable
{
    private readonly TestClock clock = new();
    private ServerFactory? factory;

    public async ValueTask DisposeAsync()
    {
        if (factory is not null) await factory.DisposeAsync();
    }

    private ServerFactory Server(bool onOpsPort) => factory = new ServerFactory(postgres.ConnectionString, clock,
        onOpsPort ? new Dictionary<string, string> { ["Operations:Port"] = "0" } : null);

    [Fact]
    public async Task OnThePublicPort_OpsAreNotFound()
    {
        var http = Server(onOpsPort: false).CreateClient();
        var cancel = TestContext.Current.CancellationToken;

        Assert.Equal(HttpStatusCode.NotFound, (await http.GetAsync("/ops/status", cancel)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await http.PostAsync("/ops/drain", null, cancel)).StatusCode);
        Assert.False(factory!.Services.GetRequiredService<ILobbyService>().Draining);
    }

    [Fact]
    public async Task OnTheOpsPort_StatusCountsWhatRuns()
    {
        var http = Server(onOpsPort: true).CreateClient();
        await using var ann = await TestPlayer.Connect(factory!, "Ann");
        await ann.CreateLobby();

        var status = await Status(http.GetAsync("/ops/status", TestContext.Current.CancellationToken));

        Assert.Equal((false, 1, 0, 1), status);
    }

    [Fact]
    public async Task DrainThenResume()
    {
        var http = Server(onOpsPort: true).CreateClient();
        var cancel = TestContext.Current.CancellationToken;
        await using var ann = await TestPlayer.Connect(factory!, "Ann");

        Assert.True((await Status(http.PostAsync("/ops/drain", null, cancel))).Draining);
        Assert.Equal("ServerDraining", (await Assert.ThrowsAsync<Refused>(() => ann.CreateLobby())).Code);
        Assert.True((await Status(http.PostAsync("/ops/drain", null, cancel))).Draining);
        Assert.False((await Status(http.PostAsync("/ops/resume", null, cancel))).Draining);
    }

    [Fact]
    public async Task RunningMatches_CountsAStartedMatch()
    {
        var http = Server(onOpsPort: true).CreateClient();
        await using var ann = await TestPlayer.Connect(factory!, "Ann");
        await using var bob = await TestPlayer.Connect(factory!, "Bob");
        var lobby = await ann.CreateLobby();
        await bob.JoinLobby(lobby.LobbyId);
        await ann.Invoke("StartMatch");
        await ann.NextStart();

        var status = await Status(http.GetAsync("/ops/status", TestContext.Current.CancellationToken));

        Assert.Equal(1, status.RunningMatches);
    }

    /// <summary>The status a response carries, read by its camelCase names.</summary>
    private static async Task<(bool Draining, int OpenLobbies, int RunningMatches, int Connections)> Status(Task<HttpResponseMessage> request)
    {
        var response = await request;
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);
        return (json.GetProperty("draining").GetBoolean(), json.GetProperty("openLobbies").GetInt32(),
            json.GetProperty("runningMatches").GetInt32(), json.GetProperty("connections").GetInt32());
    }
}
