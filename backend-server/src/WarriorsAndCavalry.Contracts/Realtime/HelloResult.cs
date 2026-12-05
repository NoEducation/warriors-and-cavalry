namespace WarriorsAndCavalry.Contracts.Realtime;

/// <summary>
/// The server's answer to <see cref="ClientHello"/>: the id the connection plays under until it closes.
/// </summary>
/// <param name="PlayerId">The player's id.</param>
public sealed record HelloResult(Guid PlayerId);
