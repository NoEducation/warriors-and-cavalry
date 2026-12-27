namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>One person of a match, as every player sees them.</summary>
/// <param name="Slot">The player's slot: which castle site they start on. Slots may have gaps.</param>
/// <param name="DisplayName">The player's name.</param>
/// <param name="Team">Their team; players of one team are allies.</param>
public sealed record MatchPlayer(int Slot, string DisplayName, int Team);
