namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>One player of a match, as every player sees them.</summary>
/// <param name="Slot">The player's slot: which castle they play.</param>
/// <param name="DisplayName">The player's name.</param>
public sealed record MatchPlayer(int Slot, string DisplayName);
