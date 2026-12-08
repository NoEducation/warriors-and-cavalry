using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using WarriorsAndCavalry.Lobby.Application;
using WarriorsAndCavalry.Shared.Cqrs;

namespace WarriorsAndCavalry.Lobby;

/// <summary>
/// The lobby: rooms where players meet, choose a seed and start a match. <c>Program.cs</c> calls
/// <see cref="AddLobby"/> and <see cref="MapLobby"/>. Another feature implements <see cref="ILobbyNotifier"/> (Realtime,
/// over the hub); the matches feature makes the match.
/// </summary>
public static class LobbyModule
{
    /// <summary>Registers the lobby options (validated at start), the registry, the service, and the module's command and query handlers.</summary>
    /// <param name="services">The server's services.</param>
    /// <returns>The same services, for chaining.</returns>
    public static IServiceCollection AddLobby(this IServiceCollection services)
    {
        services.AddOptions<LobbyOptions>().BindConfiguration(LobbyOptions.Section).ValidateDataAnnotations().ValidateOnStart();
        services.AddSingleton(provider =>
        {
            var options = provider.GetRequiredService<IOptions<LobbyOptions>>().Value;
            return new LobbyRegistry(options.Capacity, options.MaxOpenLobbies);
        });
        services.AddSingleton<ILobbyService, LobbyService>();
        services.AddCqrs(typeof(LobbyModule).Assembly);
        return services;
    }

    /// <summary>Maps <c>GET /dev/lobbies</c>, every open lobby with its members, in Development only.</summary>
    /// <param name="app">The app.</param>
    /// <returns>The same app, for chaining.</returns>
    public static WebApplication MapLobby(this WebApplication app)
    {
        if (app.Environment.IsDevelopment())
            app.MapGet("/dev/lobbies", (ILobbyService lobby) => lobby.Describe());
        return app;
    }
}
