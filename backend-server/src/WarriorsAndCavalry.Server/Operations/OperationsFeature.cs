using Microsoft.Extensions.Options;
using WarriorsAndCavalry.Lobby.Application;
using WarriorsAndCavalry.Matches.Application;
using WarriorsAndCavalry.Server.Realtime;

namespace WarriorsAndCavalry.Server.Operations;

/// <summary>
/// The operations endpoints the deploy script calls before swapping containers: <c>GET /ops/status</c>,
/// <c>POST /ops/drain</c> and <c>POST /ops/resume</c>, each answering the <see cref="OpsStatus"/>. They answer only on
/// <see cref="OperationsOptions.Port"/> (8081, never published); on any other port they are not found. In a container
/// the server listens on both ports (<c>ASPNETCORE_HTTP_PORTS=8080;8081</c>). <c>Program.cs</c> calls
/// <see cref="AddOperations"/> and <see cref="MapOperations"/>.
/// </summary>
public static class OperationsFeature
{
    /// <summary>Registers the operations options, validated at start.</summary>
    /// <param name="services">The server's services.</param>
    /// <returns>The same services, for chaining.</returns>
    public static IServiceCollection AddOperations(this IServiceCollection services)
    {
        services.AddOptions<OperationsOptions>().BindConfiguration(OperationsOptions.Section).ValidateDataAnnotations().ValidateOnStart();
        return services;
    }

    /// <summary>Maps <c>/ops/status</c>, <c>/ops/drain</c> and <c>/ops/resume</c>, answered on the operations port only.</summary>
    /// <param name="endpoints">The app's endpoint routes.</param>
    /// <returns>The same routes, for chaining.</returns>
    public static IEndpointRouteBuilder MapOperations(this IEndpointRouteBuilder endpoints)
    {
        var ops = endpoints.MapGroup("/ops").AddEndpointFilter(async (context, next) =>
        {
            var port = context.HttpContext.RequestServices.GetRequiredService<IOptions<OperationsOptions>>().Value.Port;
            return context.HttpContext.Connection.LocalPort == port ? await next(context) : Results.NotFound();
        });
        ops.MapGet("/status", Status);
        ops.MapPost("/drain", (ILobbyService lobbies, IMatchService matches, ConnectionRegistry connections) =>
        {
            lobbies.Drain();
            return Status(lobbies, matches, connections);
        });
        ops.MapPost("/resume", (ILobbyService lobbies, IMatchService matches, ConnectionRegistry connections) =>
        {
            lobbies.Resume();
            return Status(lobbies, matches, connections);
        });
        return endpoints;
    }

    private static OpsStatus Status(ILobbyService lobbies, IMatchService matches, ConnectionRegistry connections) =>
        new(lobbies.Draining, lobbies.List().Count, matches.Describe().Count, connections.Count);
}
