using WarriorsAndCavalry.Shared.Players;

namespace WarriorsAndCavalry.Matches.Domain;

/// <summary>One person of a match to be made.</summary>
/// <param name="Player">Who.</param>
/// <param name="Slot">The slot they play; slots may have gaps.</param>
/// <param name="Team">Their team; players of one team are allies.</param>
public sealed record MatchSeat(Player Player, int Slot, int Team);
