using WarriorsAndCavalry.Contracts.Lobby;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Lobby.Application;

/// <summary>
/// Rooms where players meet before a match: what the hub calls. Speaks in players and player ids; an expected "no"
/// comes back as a <see cref="OperationResult"/>. Starting a lobby makes its match through the matches feature.
/// </summary>
public interface ILobbyService
{
    /// <summary>The open lobbies, oldest first.</summary>
    /// <returns>One summary per lobby.</returns>
    IReadOnlyList<LobbySummary> List();

    /// <summary>Opens a lobby with <paramref name="host"/> in its first row, and tells the lobby browsers.</summary>
    /// <param name="host">The calling player.</param>
    /// <param name="name">The lobby's name; a blank one becomes "&lt;host&gt;'s game".</param>
    /// <param name="seed">The map seed of the match.</param>
    /// <returns>The lobby, or why not (draining, too many lobbies open, already in a lobby or a match).</returns>
    Task<OperationResult<LobbyView>> Create(Player host, string? name, uint seed);

    /// <summary>Puts <paramref name="player"/> in the lobby's first free row, castle site and team, and tells its members and the browsers.</summary>
    /// <param name="player">The calling player.</param>
    /// <param name="lobbyId">The lobby.</param>
    /// <returns>The lobby, or why not (draining, full, gone, another build, already in a lobby or a match).</returns>
    Task<OperationResult<LobbyView>> Join(Player player, Guid lobbyId);

    /// <summary>
    /// Takes <paramref name="player"/> out of their lobby and tells the others; the host leaving closes it. Nothing when
    /// they are in no lobby. Also call when a connection closes.
    /// </summary>
    /// <param name="player">The player.</param>
    /// <returns>A task that completes when everyone is told.</returns>
    Task Leave(PlayerId player);

    /// <summary>
    /// Makes one change to the lobby <paramref name="player"/> is in (a seat, a computer, the map) and tells every
    /// member, the caller included, how it looks then.
    /// </summary>
    /// <param name="player">The calling player.</param>
    /// <param name="request">What to change.</param>
    /// <returns>Success, or why not (no lobby, not the host, not their seat, the site is taken, no room).</returns>
    Task<OperationResult> Move(PlayerId player, MoveSeatRequest request);

    /// <inheritdoc cref="Move"/>
    Task<OperationResult> SetTeam(PlayerId player, SetTeamRequest request);

    /// <inheritdoc cref="Move"/>
    Task<OperationResult> SetComputer(PlayerId player, SetComputerRequest request);

    /// <inheritdoc cref="Move"/>
    Task<OperationResult> SetMap(PlayerId player, SetLobbyMapRequest request);

    /// <summary>Closes <paramref name="host"/>'s lobby and makes its match, which tells every member.</summary>
    /// <param name="host">The calling player, who must be the host.</param>
    /// <returns>Success, or why not (draining, no lobby, not the host, fewer than two players, one team only).</returns>
    Task<OperationResult> Start(PlayerId host);

    /// <summary>
    /// True while the server drains before an update: <see cref="Create"/>, <see cref="Join"/> and <see cref="Start"/>
    /// answer <c>ServerDraining</c>; running matches play on. Lives in memory, so a new server starts undrained.
    /// </summary>
    bool Draining { get; }

    /// <summary>Enters drain mode; calling it again changes nothing. Thread-safe.</summary>
    void Drain();

    /// <summary>Leaves drain mode, so lobbies and matches are taken again; calling it again changes nothing. Thread-safe.</summary>
    void Resume();

    /// <summary>Every open lobby with its members, for the development endpoint.</summary>
    /// <returns>One view per lobby.</returns>
    IReadOnlyList<LobbyView> Describe();
}
