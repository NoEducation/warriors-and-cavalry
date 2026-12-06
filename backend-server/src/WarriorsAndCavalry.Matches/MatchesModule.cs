using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using WarriorsAndCavalry.Matches.Application;
using WarriorsAndCavalry.Matches.Domain;
using WarriorsAndCavalry.Shared.Cqrs;

namespace WarriorsAndCavalry.Matches;

/// <summary>
/// The matches feature: running matches and the turn clock. <c>Program.cs</c> calls <see cref="AddMatches"/> and
/// <see cref="MapMatches"/>. Another feature implements <see cref="IMatchNotifier"/> (Realtime, over the hub).
/// </summary>
public static class MatchesModule
{
    /// <summary>Registers the match options (validated at start), the registry, the service, the turn clock, and the module's command and query handlers.</summary>
    /// <param name="services">The server's services.</param>
    /// <returns>The same services, for chaining.</returns>
    public static IServiceCollection AddMatches(this IServiceCollection services)
    {
        services.AddOptions<MatchOptions>().BindConfiguration(MatchOptions.Section).ValidateDataAnnotations().ValidateOnStart();
        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton<MatchRegistry>();
        services.AddSingleton<IMatchService, MatchService>();
        services.AddHostedService<TurnClock>();
        services.AddCqrs(typeof(MatchesModule).Assembly);
        return services;
    }

    /// <summary>Maps <c>GET /dev/matches</c>, every match with its phase and turn, in Development only.</summary>
    /// <param name="app">The app.</param>
    /// <returns>The same app, for chaining.</returns>
    public static WebApplication MapMatches(this WebApplication app)
    {
        if (app.Environment.IsDevelopment())
            app.MapGet("/dev/matches", (IMatchService matches) => matches.Describe());
        return app;
    }
}
