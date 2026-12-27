using Microsoft.Extensions.Logging;
using WarriorsAndCavalry.Contracts.Lobby;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Lobby.Domain;
using WarriorsAndCavalry.Matches.Application;
using WarriorsAndCavalry.Matches.Domain;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Lobby.Application;

/// <summary>Applies each call to the registry, then tells the players what changed once its lock is released.</summary>
internal sealed class LobbyService(
    LobbyRegistry registry,
    IMatchService matches,
    ILobbyNotifier notifier,
    ILogger<LobbyService> log) : ILobbyService
{
    /// <summary>One list sent at a time, each read when it is its turn, so the browsers never end on an old list.</summary>
    private readonly SemaphoreSlim listSending = new(1, 1);

    private int draining;

    public bool Draining => Volatile.Read(ref draining) == 1;

    public void Drain()
    {
        if (Interlocked.Exchange(ref draining, 1) == 0) log.LogInformation("Draining: new lobbies and matches refused");
    }

    public void Resume()
    {
        if (Interlocked.Exchange(ref draining, 0) == 1) log.LogInformation("Resumed");
    }

    public IReadOnlyList<LobbySummary> List() => registry.Summaries();

    public async Task<OperationResult<LobbyView>> Create(Player host, string? name, uint seed)
    {
        if (Draining) return OperationErrors.ServerDraining;
        if (matches.IsPlaying(host.Id)) return OperationErrors.AlreadyInMatch;
        var created = registry.Create(host, name, seed);
        if (created.Value is not { } lobby) return created;
        log.LogInformation("Lobby {LobbyId} '{Name}' opened by {Host} on seed {Seed}", lobby.LobbyId, lobby.Name,
            host.DisplayName, seed);
        await SendList();
        return lobby;
    }

    public async Task<OperationResult<LobbyView>> Join(Player player, Guid lobbyId)
    {
        if (Draining) return OperationErrors.ServerDraining;
        if (matches.IsPlaying(player.Id)) return OperationErrors.AlreadyInMatch;
        var joined = registry.Join(player, lobbyId);
        if (joined.Value is not { } lobby)
        {
            log.LogWarning("{Player} could not join lobby {LobbyId}: {Code}", player.DisplayName, lobbyId, joined.Error?.Code);
            return joined;
        }
        log.LogInformation("{Player} joined lobby {LobbyId}", player.DisplayName, lobbyId);
        var others = lobby.Members.Where(member => member.PlayerId != player.Id.Value).Select(member => new PlayerId(member.PlayerId));
        await notifier.LobbyUpdated([.. others], lobby);
        await SendList();
        return lobby;
    }

    public async Task Leave(PlayerId player)
    {
        if (registry.Leave(player) is not { } left) return;
        if (left.Closed)
        {
            log.LogInformation("Lobby {LobbyId} closed: the host left", left.Lobby.Id);
            await notifier.LobbyClosed(left.Remaining, new LobbyClosedNotice(left.Lobby.Id, LobbyClosedReason.HostLeft));
        }
        else
        {
            log.LogInformation("A player left lobby {LobbyId}", left.Lobby.Id);
            await notifier.LobbyUpdated(left.Remaining, left.Lobby.View());
        }
        await SendList();
    }

    public Task<OperationResult> Move(PlayerId player, MoveSeatRequest request) =>
        Change(player, lobby => lobby.Move(player, request.Row, request.Slot));

    public Task<OperationResult> SetTeam(PlayerId player, SetTeamRequest request) =>
        Change(player, lobby => lobby.SetTeam(player, request.Row, request.Team));

    public Task<OperationResult> SetComputer(PlayerId player, SetComputerRequest request) =>
        Change(player, lobby => lobby.SetComputer(player, request.Row, request.Level), listChanges: true);

    public Task<OperationResult> SetMap(PlayerId player, SetLobbyMapRequest request) =>
        Change(player, lobby => lobby.SetMap(player, request.Seed, request.Capacity), listChanges: true);

    public async Task<OperationResult> Start(PlayerId host)
    {
        if (Draining) return OperationErrors.ServerDraining;
        var started = registry.Start(host);
        if (started.Value is not { } lobby) return started.Error!;
        log.LogInformation("Lobby {LobbyId} starts its match", lobby.Id);
        await matches.Create(
            lobby.Seed,
            [.. lobby.Seats.Where(seat => seat.Player is not null).Select(seat => new MatchSeat(seat.Player!, seat.Slot, seat.Team))],
            [.. lobby.Seats.Where(seat => seat.Computer is not null).Select(seat => new MatchComputer(seat.Slot, seat.Computer!.Value, seat.Team))]);
        await SendList();
        return OperationResult.Ok();
    }

    public IReadOnlyList<LobbyView> Describe() => registry.Views();

    /// <summary>Makes <paramref name="change"/> and tells the members, and the browsers when the list shows it.</summary>
    private async Task<OperationResult> Change(PlayerId player, Func<LobbyRoom, OperationError?> change, bool listChanges = false)
    {
        var changed = registry.Change(player, change);
        if (changed.Value is not { } lobby) return changed.Error!;
        await notifier.LobbyUpdated([.. lobby.Members.Select(member => new PlayerId(member.PlayerId))], lobby);
        if (listChanges) await SendList();
        return OperationResult.Ok();
    }

    private async Task SendList()
    {
        await listSending.WaitAsync();
        try
        {
            await notifier.LobbiesChanged(registry.Summaries());
        }
        finally
        {
            listSending.Release();
        }
    }
}
