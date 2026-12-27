namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>One person in a lobby.</summary>
/// <param name="PlayerId">The player's id, as <c>HelloResult</c> gave it to them.</param>
/// <param name="DisplayName">The player's name.</param>
/// <param name="Row">Their row in the lobby's list; it stays the same until they leave.</param>
/// <param name="Slot">The slot they will play: their castle site on the map.</param>
/// <param name="Team">Their team, from 1; players of one team are allies.</param>
public sealed record LobbyMember(Guid PlayerId, string DisplayName, int Row, int Slot, int Team);
