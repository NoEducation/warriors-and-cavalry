namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>Moves a player of the caller's lobby to a castle site, swapping with a computer that holds it.</summary>
/// <param name="Row">The player's row: the caller's own, or for the host also a computer's.</param>
/// <param name="Slot">The castle site.</param>
public sealed record MoveSeatRequest(int Row, int Slot);
