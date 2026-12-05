namespace WarriorsAndCavalry.Contracts.Realtime;

/// <summary>
/// A client's first call after connecting: which protocol it speaks and the name the player goes by.
/// </summary>
/// <param name="ProtocolVersion">The client's protocol version; must equal <see cref="Realtime.ProtocolVersion.Current"/>.</param>
/// <param name="DisplayName">The player's name, shown to the other players.</param>
public sealed record ClientHello(int ProtocolVersion, string DisplayName);
