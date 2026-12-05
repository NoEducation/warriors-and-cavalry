namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>Opens a lobby with the caller as its host.</summary>
/// <param name="Name">The lobby's name; a blank one becomes "&lt;host&gt;'s game".</param>
/// <param name="Seed">The map seed the match will be played on.</param>
public sealed record CreateLobbyRequest(string Name, uint Seed);
