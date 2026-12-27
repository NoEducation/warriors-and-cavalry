namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>Puts a player of the caller's lobby in a team.</summary>
/// <param name="Row">The player's row: the caller's own, or for the host also a computer's.</param>
/// <param name="Team">The team, from 1.</param>
public sealed record SetTeamRequest(int Row, int Team);
