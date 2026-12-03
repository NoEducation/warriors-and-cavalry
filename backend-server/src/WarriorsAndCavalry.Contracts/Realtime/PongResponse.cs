namespace WarriorsAndCavalry.Contracts.Realtime;

/// <summary>
/// The server's answer to a <see cref="PingRequest"/>.
/// </summary>
/// <param name="Echo">The request's <see cref="PingRequest.Echo"/>, unchanged.</param>
/// <param name="ServerTimeUtc">The server's clock, in UTC, when it answered.</param>
public sealed record PongResponse(string Echo, DateTimeOffset ServerTimeUtc);
