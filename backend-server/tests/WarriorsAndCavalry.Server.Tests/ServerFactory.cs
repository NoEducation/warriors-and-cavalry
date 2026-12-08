using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using WarriorsAndCavalry.Matches.Application;

namespace WarriorsAndCavalry.Server.Tests;

/// <summary>
/// A real server host whose <c>gamedb</c> connection string points wherever the test says. Given a <see cref="TestClock"/>,
/// the server runs on it and its turn clock is stopped: the test closes turns itself with <see cref="CloseDueTurns"/>.
/// Extra <c>settings</c> are configuration keys and values for the server (e.g. <c>Realtime:SimulatedLatency:Milliseconds</c>);
/// <c>services</c> changes the server's services (e.g. swaps in a stand-in).
/// </summary>
public sealed class ServerFactory(
    string connectionString,
    TestClock? clock = null,
    IReadOnlyDictionary<string, string>? settings = null,
    Action<IServiceCollection>? services = null)
    : WebApplicationFactory<Program>
{
    /// <summary>A connection string to a port nothing listens on.</summary>
    public const string Unreachable = "Host=127.0.0.1;Port=1;Database=game;Username=x;Password=x;Timeout=2";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("ConnectionStrings:gamedb", connectionString);
        foreach (var (key, value) in settings ?? new Dictionary<string, string>()) builder.UseSetting(key, value);
        if (services is not null) builder.ConfigureTestServices(services);
        if (clock is null) return;
        builder.ConfigureTestServices(collection =>
        {
            collection.RemoveAll<TimeProvider>();
            collection.AddSingleton<TimeProvider>(clock);
            var turnClock = collection.Single(each =>
                each.ServiceType == typeof(IHostedService) && each.ImplementationType == typeof(TurnClock));
            collection.Remove(turnClock);
        });
    }

    /// <summary>What the turn clock does on a beat: closes and sends every running match's due turns.</summary>
    public Task CloseDueTurns() => Services.GetRequiredService<IMatchService>().CloseDueTurns();

    /// <summary>
    /// A SignalR connection to the game hub, running over the in-memory test server; <paramref name="headers"/> go on
    /// every request it makes (e.g. <c>X-Forwarded-For</c>).
    /// </summary>
    public HubConnection CreateHubConnection(IDictionary<string, string>? headers = null) =>
        new HubConnectionBuilder()
            .WithUrl(new Uri(Server.BaseAddress, "hubs/game"), options =>
            {
                options.HttpMessageHandlerFactory = _ => Server.CreateHandler();
                options.Transports = HttpTransportType.LongPolling;
                foreach (var (name, value) in headers ?? new Dictionary<string, string>()) options.Headers[name] = value;
            })
            .Build();
}
