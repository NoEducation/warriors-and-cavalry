using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using WarriorsAndCavalry.Lobby.Application;
using WarriorsAndCavalry.Matches.Application;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// The realtime feature: SignalR, the game hub, which player each connection is, and the notifiers that tell players
/// about their lobby and match over the hub. <c>Program.cs</c> calls <see cref="AddRealtime"/> and <see cref="MapRealtime"/>.
/// </summary>
public static class RealtimeFeature
{
    /// <summary>
    /// Registers SignalR with its result filter (every hub answer is a <c>HubResult</c>), the clock the hubs use, the connection registry with its limits (<see cref="ConnectionLimitsOptions"/>) and the hub's lobby and match notifiers; and
    /// the simulated latency (<see cref="SimulatedLatencyOptions"/>, Development only) on every call and message.
    /// </summary>
    /// <param name="services">The server's services.</param>
    /// <returns>The same services, for chaining.</returns>
    public static IServiceCollection AddRealtime(this IServiceCollection services)
    {
        services.AddSignalR(hub =>
        {
            // First added runs outermost: the result filter also sees what the latency filter lets through.
            hub.AddFilter<HubResultFilter>();
            hub.AddFilter<LatencyHubFilter>();
        });
        services.TryAddSingleton(TimeProvider.System);
        services.AddOptions<SimulatedLatencyOptions>().BindConfiguration(SimulatedLatencyOptions.Section).ValidateDataAnnotations().ValidateOnStart();
        services.AddSingleton(provider => SimulatedLatency.From(
            provider.GetRequiredService<IOptions<SimulatedLatencyOptions>>(),
            provider.GetRequiredService<IHostEnvironment>(),
            provider.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(SimulatedLatency))));
        services.AddSingleton<HubResultFilter>();
        services.AddSingleton<LatencyHubFilter>();
        services.AddSingleton<IClientOutbox>(provider =>
        {
            var hub = provider.GetRequiredService<IHubContext<GameHub, IGameClient>>();
            var latency = provider.GetRequiredService<SimulatedLatency>();
            if (!latency.Active) return new ImmediateOutbox(hub);
            return new LatencyOutbox(
                connection => hub.Clients.Client(connection), group => hub.Clients.Group(group), latency,
                provider.GetRequiredService<TimeProvider>(), provider.GetRequiredService<ILogger<LatencyOutbox>>());
        });
        services.AddOptions<ConnectionLimitsOptions>().BindConfiguration(ConnectionLimitsOptions.Section).ValidateDataAnnotations().ValidateOnStart();
        services.AddSingleton<ConnectionRegistry>();
        services.AddSingleton<ILobbyNotifier, HubLobbyNotifier>();
        services.AddSingleton<IMatchNotifier, HubMatchNotifier>();
        return services;
    }

    /// <summary>Maps <see cref="GameHub"/> at <see cref="GameHub.Path"/>.</summary>
    /// <param name="endpoints">The app's endpoint routes.</param>
    /// <returns>The same routes, for chaining.</returns>
    public static IEndpointRouteBuilder MapRealtime(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapHub<GameHub>(GameHub.Path);
        return endpoints;
    }
}
