namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>One player in a lobby.</summary>
/// <param name="PlayerId">The player's id, as <c>HelloResult</c> gave it to them.</param>
/// <param name="DisplayName">The player's name.</param>
/// <param name="Slot">The slot they will play: 0 for the host.</param>
public sealed record LobbyMember(Guid PlayerId, string DisplayName, int Slot);
