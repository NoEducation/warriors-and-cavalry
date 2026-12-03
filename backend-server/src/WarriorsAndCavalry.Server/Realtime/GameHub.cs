using Microsoft.AspNetCore.SignalR;
using WarriorsAndCavalry.Contracts.Realtime;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// The SignalR hub game clients connect to, at <see cref="Path"/>.
/// </summary>
/// <param name="clock">The server clock, stamped on replies.</param>
public sealed class GameHub(TimeProvider clock) : Hub<IGameClient>
{
    /// <summary>The URL path the hub is mapped at.</summary>
    public const string Path = "/hubs/game";

    /// <summary>
    /// Answers a ping with its echo text and the server's UTC time. Clients call it to check the connection.
    /// </summary>
    /// <param name="request">The client's ping.</param>
    /// <returns>The pong.</returns>
    public Task<PongResponse> Ping(PingRequest request) =>
        Task.FromResult(new PongResponse(request.Echo, clock.GetUtcNow()));
}
