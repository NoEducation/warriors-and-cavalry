namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>One open lobby as the lobby list shows it.</summary>
/// <param name="LobbyId">The lobby's id, sent with <see cref="JoinLobbyRequest"/>.</param>
/// <param name="Name">The lobby's name.</param>
/// <param name="HostName">The host's display name.</param>
/// <param name="HostBuildId">The host's build; only a client of the same build can join.</param>
/// <param name="Players">How many players are in it, computers included.</param>
/// <param name="Capacity">How many players it holds.</param>
public sealed record LobbySummary(Guid LobbyId, string Name, string HostName, string HostBuildId, int Players, int Capacity);
