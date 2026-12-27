namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>One computer player of a match. Every client plays it itself, from the same world, so it sends no commands.</summary>
/// <param name="Slot">The slot it plays: its castle site.</param>
/// <param name="Level">How well it plays.</param>
/// <param name="Team">Its team; players of one team are allies.</param>
public sealed record MatchComputer(int Slot, ComputerLevel Level, int Team);
