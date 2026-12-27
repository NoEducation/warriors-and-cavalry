using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Shared.Players;

namespace WarriorsAndCavalry.Matches.Application;

/// <summary>
/// What a match tells its players. The Matches feature defines it and the Realtime feature implements it over the
/// hub, so the match rules never reference SignalR. A player without a connection any more is skipped.
/// </summary>
public interface IMatchNotifier
{
    /// <summary>Tells <paramref name="player"/> their match was made: the world to make and their slot.</summary>
    /// <param name="player">Who to tell.</param>
    /// <param name="start">Their own <c>MatchStart</c>.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task MatchStarting(PlayerId player, MatchStart start);

    /// <summary>Sends a closed turn to <paramref name="players"/>.</summary>
    /// <param name="players">Who to tell.</param>
    /// <param name="turn">The turn.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task TurnClosed(IReadOnlyList<PlayerId> players, Turn turn);

    /// <summary>Tells <paramref name="players"/> their worlds drifted apart; the match is over.</summary>
    /// <param name="players">Who to tell.</param>
    /// <param name="notice">The differing checksums.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task Desynced(IReadOnlyList<PlayerId> players, DesyncNotice notice);

    /// <summary>Tells <paramref name="players"/> another player is gone, and whether the match is over with them.</summary>
    /// <param name="players">Who to tell.</param>
    /// <param name="notice">Who left, why, and whether the match is over.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task PlayerLeft(IReadOnlyList<PlayerId> players, PlayerLeftNotice notice);

    /// <summary>Tells <paramref name="players"/> the server ended the match.</summary>
    /// <param name="players">Who to tell.</param>
    /// <param name="notice">Why.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task MatchAborted(IReadOnlyList<PlayerId> players, MatchAbortedNotice notice);
}
