namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>A lobby as its members see it: sent when they create or join it and whenever someone joins or leaves.</summary>
/// <param name="LobbyId">The lobby's id.</param>
/// <param name="Name">The lobby's name.</param>
/// <param name="Seed">The map seed the match will be played on (an unsigned 32-bit number).</param>
/// <param name="HostPlayerId">The host's player id: the one member who can start the match.</param>
/// <param name="HostBuildId">The host's build.</param>
/// <param name="Capacity">How many players it holds; the host can start once it is full.</param>
/// <param name="Members">Every member, by slot.</param>
public sealed record LobbyView(
    Guid LobbyId,
    string Name,
    uint Seed,
    Guid HostPlayerId,
    string HostBuildId,
    int Capacity,
    IReadOnlyList<LobbyMember> Members);
