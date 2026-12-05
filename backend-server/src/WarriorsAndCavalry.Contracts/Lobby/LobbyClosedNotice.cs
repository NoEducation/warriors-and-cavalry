namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>Sent to the members of a lobby that closed without starting.</summary>
/// <param name="LobbyId">The lobby.</param>
/// <param name="Reason">Why it closed.</param>
public sealed record LobbyClosedNotice(Guid LobbyId, LobbyClosedReason Reason);
