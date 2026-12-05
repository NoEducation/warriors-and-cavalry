using Microsoft.AspNetCore.SignalR;
using WarriorsAndCavalry.Contracts.Lobby;
using WarriorsAndCavalry.Server.Lobby;
using WarriorsAndCavalry.Server.Players;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>Tells players about lobbies over the game hub: the list to the browser group, the rest to each member.</summary>
internal sealed class HubLobbyNotifier(IHubContext<GameHub, IGameClient> hub, ConnectionRegistry connections) : ILobbyNotifier
{
    public Task LobbiesChanged(IReadOnlyList<LobbySummary> lobbies) =>
        hub.Clients.Group(HubGroups.LobbyBrowser).LobbiesChanged(lobbies);

    public Task LobbyUpdated(IReadOnlyList<PlayerId> players, LobbyView lobby) => To(players).LobbyUpdated(lobby);

    public Task LobbyClosed(IReadOnlyList<PlayerId> players, LobbyClosedNotice notice) => To(players).LobbyClosed(notice);

    /// <summary>The connections of <paramref name="players"/> that are still open.</summary>
    private IGameClient To(IReadOnlyList<PlayerId> players) =>
        hub.Clients.Clients([.. players.Select(connections.ConnectionOf).OfType<string>()]);
}
