namespace WarriorsAndCavalry.Contracts.Realtime;

/// <summary>
/// A client's ping to the game hub. Send it to check that the connection to the server works.
/// </summary>
/// <param name="Echo">Any text; the server sends it back unchanged in <see cref="PongResponse.Echo"/>.</param>
public sealed record PingRequest(string Echo);
