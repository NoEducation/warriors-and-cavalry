using WarriorsAndCavalry.Contracts.Lobby;
using WarriorsAndCavalry.Lobby.Application;
using WarriorsAndCavalry.Shared.Players;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>Tells players about lobbies over the game hub: the list to the browser group, the rest to each member.</summary>
internal sealed class HubLobbyNotifier(IClientOutbox outbox, ConnectionRegistry connections) : ILobbyNotifier
{
    public Task LobbiesChanged(IReadOnlyList<LobbySummary> lobbies) =>
        outbox.SendToGroup(HubGroups.LobbyBrowser, client => client.LobbiesChanged(lobbies));

    public Task LobbyUpdated(IReadOnlyList<PlayerId> players, LobbyView lobby) => To(players, client => client.LobbyUpdated(lobby));

    public Task LobbyClosed(IReadOnlyList<PlayerId> players, LobbyClosedNotice notice) => To(players, client => client.LobbyClosed(notice));

    /// <summary>Sends to the connections of <paramref name="players"/> that are still open.</summary>
    private Task To(IReadOnlyList<PlayerId> players, Func<IGameClient, Task> send) =>
        Task.WhenAll(players.Select(connections.ConnectionOf).OfType<string>().Select(connection => outbox.Send(connection, send)));
}
