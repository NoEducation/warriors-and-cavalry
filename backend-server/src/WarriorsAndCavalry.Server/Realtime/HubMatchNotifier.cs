using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Matches.Application;
using WarriorsAndCavalry.Shared.Players;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>Tells players about their match over the game hub, finding each player's connection in the registry.</summary>
internal sealed class HubMatchNotifier(IClientOutbox outbox, ConnectionRegistry connections) : IMatchNotifier
{
    public Task MatchStarting(PlayerId player, MatchStart start) => To([player], client => client.MatchStarting(start));

    public Task TurnClosed(IReadOnlyList<PlayerId> players, Turn turn) => To(players, client => client.TurnClosed(turn));

    public Task Desynced(IReadOnlyList<PlayerId> players, DesyncNotice notice) => To(players, client => client.Desynced(notice));

    public Task PlayerLeft(IReadOnlyList<PlayerId> players, PlayerLeftNotice notice) => To(players, client => client.PlayerLeft(notice));

    public Task MatchAborted(IReadOnlyList<PlayerId> players, MatchAbortedNotice notice) =>
        To(players, client => client.MatchAborted(notice));

    /// <summary>Sends to the connections of <paramref name="players"/> that are still open.</summary>
    private Task To(IReadOnlyList<PlayerId> players, Func<IGameClient, Task> send) =>
        Task.WhenAll(players.Select(connections.ConnectionOf).OfType<string>().Select(connection => outbox.Send(connection, send)));
}
