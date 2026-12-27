namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>A lobby as its members see it: sent when they create or join it and whenever anything in it changes.</summary>
/// <param name="LobbyId">The lobby's id.</param>
/// <param name="Revision">Counts the lobby's changes. Views can arrive out of order: one with a lower number than the last is old.</param>
/// <param name="Name">The lobby's name.</param>
/// <param name="Seed">The map seed the match will be played on (an unsigned 32-bit number).</param>
/// <param name="HostPlayerId">The host's player id: the one member who can start the match.</param>
/// <param name="HostBuildId">The host's build.</param>
/// <param name="Capacity">How many players it holds, computers included: the castle sites of its map.</param>
/// <param name="Members">Every person in it, by row.</param>
/// <param name="Computers">Every computer in it, by row.</param>
public sealed record LobbyView(
    Guid LobbyId,
    int Revision,
    string Name,
    uint Seed,
    Guid HostPlayerId,
    string HostBuildId,
    int Capacity,
    IReadOnlyList<LobbyMember> Members,
    IReadOnlyList<LobbyComputer> Computers);
