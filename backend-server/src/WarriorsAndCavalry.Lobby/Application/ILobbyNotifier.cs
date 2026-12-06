using WarriorsAndCavalry.Contracts.Lobby;
using WarriorsAndCavalry.Shared.Players;

namespace WarriorsAndCavalry.Lobby.Application;

/// <summary>What the lobby tells players. Implemented by the realtime feature, over the game hub.</summary>
public interface ILobbyNotifier
{
    /// <summary>Sends the open lobbies to every player looking at the lobby list.</summary>
    /// <param name="lobbies">The open lobbies, oldest first.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task LobbiesChanged(IReadOnlyList<LobbySummary> lobbies);

    /// <summary>Tells <paramref name="players"/> how their lobby looks now.</summary>
    /// <param name="players">Members of the lobby.</param>
    /// <param name="lobby">The lobby.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task LobbyUpdated(IReadOnlyList<PlayerId> players, LobbyView lobby);

    /// <summary>Tells <paramref name="players"/> their lobby closed.</summary>
    /// <param name="players">The members left in it.</param>
    /// <param name="notice">Which lobby, and why.</param>
    /// <returns>A task that completes when the message is sent.</returns>
    Task LobbyClosed(IReadOnlyList<PlayerId> players, LobbyClosedNotice notice);
}
