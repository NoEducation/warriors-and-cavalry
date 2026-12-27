using WarriorsAndCavalry.Contracts.Matches;

namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>One computer player in a lobby.</summary>
/// <param name="Row">Its row in the lobby's list.</param>
/// <param name="Slot">The slot it will play: its castle site on the map.</param>
/// <param name="Team">Its team, from 1.</param>
/// <param name="Level">How well it plays.</param>
public sealed record LobbyComputer(int Row, int Slot, int Team, ComputerLevel Level);
