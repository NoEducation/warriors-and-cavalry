using WarriorsAndCavalry.Contracts.Lobby;
using WarriorsAndCavalry.Contracts.Matches;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// The calls the server makes on a connected game client (<c>docs/multiplayer-protocol.md</c>, server → client).
/// </summary>
public interface IGameClient
{
    /// <summary>The open lobbies changed; sent to the connections looking at the lobby list.</summary>
    /// <param name="lobbies">The open lobbies, oldest first.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task LobbiesChanged(IReadOnlyList<LobbySummary> lobbies);

    /// <summary>Someone joined or left the client's lobby.</summary>
    /// <param name="lobby">The lobby as it is now.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task LobbyUpdated(LobbyView lobby);

    /// <summary>The client's lobby closed without starting.</summary>
    /// <param name="notice">Which lobby, and why.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task LobbyClosed(LobbyClosedNotice notice);

    /// <summary>A match was made: the client makes the world, then calls <c>MatchReady</c>.</summary>
    /// <param name="start">The world, the players, the client's own slot and the lockstep numbers.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task MatchStarting(MatchStart start);

    /// <summary>A turn of the client's match closed.</summary>
    /// <param name="turn">The turn.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task TurnClosed(Turn turn);

    /// <summary>The players' checksums differ; the match is over.</summary>
    /// <param name="notice">The differing checksums.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task Desynced(DesyncNotice notice);

    /// <summary>Another player left or lost their connection; the match is over.</summary>
    /// <param name="notice">Who, and why.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task PlayerLeft(PlayerLeftNotice notice);

    /// <summary>The server ended the match.</summary>
    /// <param name="notice">Why.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task MatchAborted(MatchAbortedNotice notice);
}
