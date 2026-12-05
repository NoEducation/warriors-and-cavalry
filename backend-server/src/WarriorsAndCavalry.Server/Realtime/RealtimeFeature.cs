using Microsoft.Extensions.DependencyInjection.Extensions;
using WarriorsAndCavalry.Server.Lobby;
using WarriorsAndCavalry.Server.Matches;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// The realtime feature: SignalR, the game hub, which player each connection is, and the notifiers that tell players
/// about their lobby and match over the hub. <c>Program.cs</c> calls <see cref="AddRealtime"/> and <see cref="MapRealtime"/>.
/// </summary>
public static class RealtimeFeature
{
    /// <summary>Registers SignalR, the clock the hubs use, the connection registry and the hub's lobby and match notifiers.</summary>
    /// <param name="services">The server's services.</param>
    /// <returns>The same services, for chaining.</returns>
    public static IServiceCollection AddRealtime(this IServiceCollection services)
    {
        services.AddSignalR();
        services.TryAddSingleton(TimeProvider.System);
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
