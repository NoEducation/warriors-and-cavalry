namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// The realtime feature: SignalR and the game hub. <c>Program.cs</c> calls <see cref="AddRealtime"/> and
/// <see cref="MapRealtime"/>.
/// </summary>
public static class RealtimeFeature
{
    /// <summary>Registers SignalR and the clock the hubs use.</summary>
    /// <param name="services">The server's services.</param>
    /// <returns>The same services, for chaining.</returns>
    public static IServiceCollection AddRealtime(this IServiceCollection services)
    {
        services.AddSignalR();
        services.AddSingleton(TimeProvider.System);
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
