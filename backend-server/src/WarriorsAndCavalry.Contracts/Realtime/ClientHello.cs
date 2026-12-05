namespace WarriorsAndCavalry.Contracts.Realtime;

/// <summary>
/// A client's first call after connecting: which protocol it speaks, which build it is and the name the player goes by.
/// A later Hello on the same connection renames the player.
/// </summary>
/// <param name="ProtocolVersion">The client's protocol version; must equal <see cref="Realtime.ProtocolVersion.Current"/>.</param>
/// <param name="BuildId">The client's build (its git commit, or <c>dev</c>); a lobby admits only its host's build.</param>
/// <param name="DisplayName">The player's name, shown to the other players.</param>
public sealed record ClientHello(int ProtocolVersion, string BuildId, string DisplayName);
