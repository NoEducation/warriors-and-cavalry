using Microsoft.AspNetCore.SignalR;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Server.Matches;
using WarriorsAndCavalry.Server.Players;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>Tells players about their match over the game hub, finding each player's connection in the registry.</summary>
internal sealed class HubMatchNotifier(IHubContext<GameHub, IGameClient> hub, ConnectionRegistry connections) : IMatchNotifier
{
    public Task MatchStarting(PlayerId player, MatchStart start) =>
        connections.ConnectionOf(player) is { } connection ? hub.Clients.Client(connection).MatchStarting(start) : Task.CompletedTask;

    public Task TurnClosed(IReadOnlyList<PlayerId> players, Turn turn) => To(players).TurnClosed(turn);

    public Task Desynced(IReadOnlyList<PlayerId> players, DesyncNotice notice) => To(players).Desynced(notice);

    public Task PlayerLeft(IReadOnlyList<PlayerId> players, PlayerLeftNotice notice) => To(players).PlayerLeft(notice);

    public Task MatchAborted(IReadOnlyList<PlayerId> players, MatchAbortedNotice notice) => To(players).MatchAborted(notice);

    /// <summary>The connections of <paramref name="players"/> that are still open.</summary>
    private IGameClient To(IReadOnlyList<PlayerId> players) =>
        hub.Clients.Clients([.. players.Select(connections.ConnectionOf).OfType<string>()]);
}
