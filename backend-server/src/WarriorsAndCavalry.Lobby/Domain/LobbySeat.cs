using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Shared.Players;

namespace WarriorsAndCavalry.Lobby.Domain;

/// <summary>One taken row of a lobby: a person (<paramref name="Player"/>) or a computer (<paramref name="Computer"/>), never both.</summary>
/// <param name="Slot">Their castle site.</param>
/// <param name="Team">Their team, from 1.</param>
/// <param name="Player">The person; null for a computer.</param>
/// <param name="Computer">The computer's level; null for a person.</param>
internal sealed record LobbySeat(int Slot, int Team, Player? Player, ComputerLevel? Computer);
