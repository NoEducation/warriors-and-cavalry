using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.SignalR.Client;

namespace WarriorsAndCavalry.Server.Tests;

/// <summary>A real server host whose <c>gamedb</c> connection string points wherever the test says.</summary>
public sealed class ServerFactory(string connectionString) : WebApplicationFactory<Program>
{
    /// <summary>A connection string to a port nothing listens on.</summary>
    public const string Unreachable = "Host=127.0.0.1;Port=1;Database=game;Username=x;Password=x;Timeout=2";

    protected override void ConfigureWebHost(IWebHostBuilder builder) =>
        builder.UseSetting("ConnectionStrings:gamedb", connectionString);

    /// <summary>A SignalR connection to the game hub, running over the in-memory test server.</summary>
    public HubConnection CreateHubConnection() =>
        new HubConnectionBuilder()
            .WithUrl(new Uri(Server.BaseAddress, "hubs/game"), options =>
            {
                options.HttpMessageHandlerFactory = _ => Server.CreateHandler();
                options.Transports = HttpTransportType.LongPolling;
            })
            .Build();
}
