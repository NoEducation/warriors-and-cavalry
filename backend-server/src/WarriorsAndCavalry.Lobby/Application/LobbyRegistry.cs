using WarriorsAndCavalry.Contracts.Lobby;
using WarriorsAndCavalry.Lobby.Domain;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Lobby.Application;

/// <summary>
/// Every open lobby and which lobby each player is in, behind one lock. Each call checks the rules, changes the
/// lobbies and returns what happened; <see cref="LobbyService"/> sends the news after the lock is released.
/// </summary>
internal sealed class LobbyRegistry(int maxPlayers, int maxOpenLobbies)
{
    private readonly Lock gate = new();
    private readonly List<LobbyRoom> lobbies = [];
    private readonly Dictionary<PlayerId, LobbyRoom> byPlayer = [];

    /// <summary>
    /// Opens a lobby hosted by <paramref name="host"/>; a blank name becomes "&lt;host&gt;'s game". Refused with
    /// <c>ServerFull</c> when <c>maxOpenLobbies</c> are already open.
    /// </summary>
    public OperationResult<LobbyView> Create(Player host, string? name, uint seed)
    {
        lock (gate)
        {
            if (byPlayer.ContainsKey(host.Id)) return OperationErrors.AlreadyInLobby;
            if (lobbies.Count >= maxOpenLobbies) return OperationErrors.ServerFull;
            var lobby = new LobbyRoom(Guid.NewGuid(), CleanName(name, host), seed, host, maxPlayers);
            lobbies.Add(lobby);
            byPlayer[host.Id] = lobby;
            return lobby.View();
        }
    }

    /// <summary>Puts <paramref name="player"/> in lobby <paramref name="lobbyId"/>'s first free row, castle site and team.</summary>
    public OperationResult<LobbyView> Join(Player player, Guid lobbyId)
    {
        lock (gate)
        {
            if (byPlayer.ContainsKey(player.Id)) return OperationErrors.AlreadyInLobby;
            if (lobbies.Find(each => each.Id == lobbyId) is not { } lobby) return OperationErrors.LobbyGone;
            if (lobby.Host.BuildId != player.BuildId) return OperationErrors.BuildMismatch;
            if (lobby.IsFull) return OperationErrors.LobbyFull;
            lobby.Add(player);
            byPlayer[player.Id] = lobby;
            return lobby.View();
        }
    }

    /// <summary>
    /// Takes <paramref name="player"/> out of their lobby; the host leaving closes it (its other members are out
    /// too). Null when they are in none.
    /// </summary>
    public LeaveOutcome? Leave(PlayerId player)
    {
        lock (gate)
        {
            if (!byPlayer.Remove(player, out var lobby)) return null;
            if (lobby.Host.Id != player)
            {
                lobby.Remove(player);
                return new LeaveOutcome(lobby, lobby.PlayerIds, Closed: false);
            }
            Close(lobby);
            return new LeaveOutcome(lobby, [.. lobby.PlayerIds.Where(each => each != player)], Closed: true);
        }
    }

    /// <summary>
    /// Closes <paramref name="host"/>'s lobby to start its match: allowed for the host only, with two players or more in two teams or more. The
    /// lobby is returned with its members, who are then in no lobby.
    /// </summary>
    public OperationResult<LobbyRoom> Start(PlayerId host)
    {
        lock (gate)
        {
            if (!byPlayer.TryGetValue(host, out var lobby)) return OperationErrors.LobbyGone;
            if (lobby.Host.Id != host) return OperationErrors.NotHost;
            if (lobby.StartProblem() is { } problem) return problem;
            Close(lobby);
            return lobby;
        }
    }

    /// <summary>
    /// Applies <paramref name="change"/> to <paramref name="player"/>'s lobby, whose rules may refuse it; the lobby as
    /// it is then, or why not (<c>LobbyGone</c> when they are in none).
    /// </summary>
    public OperationResult<LobbyView> Change(PlayerId player, Func<LobbyRoom, OperationError?> change)
    {
        lock (gate)
        {
            if (!byPlayer.TryGetValue(player, out var lobby)) return OperationErrors.LobbyGone;
            return change(lobby) is { } refusal ? refusal : lobby.View();
        }
    }

    /// <summary>The open lobbies, oldest first, as the list shows them.</summary>
    public IReadOnlyList<LobbySummary> Summaries()
    {
        lock (gate) return [.. lobbies.Select(lobby => lobby.Summary())];
    }

    /// <summary>The open lobbies, oldest first, as their members see them.</summary>
    public IReadOnlyList<LobbyView> Views()
    {
        lock (gate) return [.. lobbies.Select(lobby => lobby.View())];
    }

    private void Close(LobbyRoom lobby)
    {
        lobbies.Remove(lobby);
        foreach (var member in lobby.PlayerIds) byPlayer.Remove(member);
    }

    private static string CleanName(string? name, Player host)
    {
        var clean = (name ?? "").Trim();
        if (clean.Length == 0) clean = $"{host.DisplayName}'s game";
        return clean.Length > LobbyOptions.MaxNameLength ? clean[..LobbyOptions.MaxNameLength] : clean;
    }
}
