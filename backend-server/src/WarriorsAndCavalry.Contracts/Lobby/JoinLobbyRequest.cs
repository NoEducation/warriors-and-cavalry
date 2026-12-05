namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>Joins an open lobby.</summary>
/// <param name="LobbyId">The lobby, from the lobby list.</param>
public sealed record JoinLobbyRequest(Guid LobbyId);
