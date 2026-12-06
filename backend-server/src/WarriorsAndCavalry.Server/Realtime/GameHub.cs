using Microsoft.AspNetCore.SignalR;
using WarriorsAndCavalry.Contracts.Lobby;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Contracts.Realtime;
using WarriorsAndCavalry.Lobby.Application;
using WarriorsAndCavalry.Matches.Application;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// The SignalR hub game clients connect to, at <see cref="Path"/>. Thin: each method finds the calling player, calls
/// one feature, and turns a refusal into a <see cref="HubException"/>. The methods are listed in
/// <c>docs/multiplayer-protocol.md</c>.
/// </summary>
/// <param name="clock">The server clock, stamped on pongs.</param>
/// <param name="players">Which player each connection is.</param>
/// <param name="lobbies">Rooms before a match.</param>
/// <param name="matches">Running matches.</param>
public sealed class GameHub(
    TimeProvider clock,
    ConnectionRegistry players,
    ILobbyService lobbies,
    IMatchService matches) : Hub<IGameClient>
{
    /// <summary>The URL path the hub is mapped at.</summary>
    public const string Path = "/hubs/game";

    /// <summary>
    /// Answers a ping with its echo text and the server's UTC time. Clients call it to check the connection.
    /// </summary>
    /// <param name="request">The client's ping.</param>
    /// <returns>The pong.</returns>
    public Task<PongResponse> Ping(PingRequest request) =>
        Task.FromResult(new PongResponse(request.Echo, clock.GetUtcNow()));

    /// <summary>
    /// The first call after connecting: checks the protocol version and makes the connection a player; a later call
    /// renames the player. Refused with <c>ProtocolMismatch:N</c> (N the server's version) when the versions differ.
    /// </summary>
    /// <param name="hello">The client's version, build and name.</param>
    /// <returns>The player's id.</returns>
    public HelloResult Hello(ClientHello hello)
    {
        if (hello.ProtocolVersion != ProtocolVersion.Current)
            throw new HubException($"ProtocolMismatch:{ProtocolVersion.Current}");
        return new HelloResult(players.Register(Context.ConnectionId, hello.DisplayName, hello.BuildId).Id.Value);
    }

    /// <summary>The open lobbies; the caller then hears <c>LobbiesChanged</c> until they create or join one.</summary>
    /// <returns>One summary per lobby, oldest first.</returns>
    public async Task<IReadOnlyList<LobbySummary>> ListLobbies()
    {
        Caller();
        await Groups.AddToGroupAsync(Context.ConnectionId, HubGroups.LobbyBrowser);
        return lobbies.List();
    }

    /// <summary>Opens a lobby with the caller as its host.</summary>
    /// <param name="request">The lobby's name and seed.</param>
    /// <returns>The lobby.</returns>
    public async Task<LobbyView> CreateLobby(CreateLobbyRequest request)
    {
        var lobby = await OperationResults.Unwrap(lobbies.Create(Caller(), request.Name, request.Seed));
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, HubGroups.LobbyBrowser);
        return lobby;
    }

    /// <summary>Joins an open lobby.</summary>
    /// <param name="request">The lobby.</param>
    /// <returns>The lobby.</returns>
    public async Task<LobbyView> JoinLobby(JoinLobbyRequest request)
    {
        var lobby = await OperationResults.Unwrap(lobbies.Join(Caller(), request.LobbyId));
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, HubGroups.LobbyBrowser);
        return lobby;
    }

    /// <summary>Leaves the caller's lobby; the host leaving closes it.</summary>
    /// <returns>A task that completes when the others are told.</returns>
    public Task LeaveLobby() => lobbies.Leave(Caller().Id);

    /// <summary>The host starts the match of their full lobby; <c>MatchStarting</c> follows for every member.</summary>
    /// <returns>A task that completes when the match is made.</returns>
    public Task StartMatch() => OperationResults.Check(lobbies.Start(Caller().Id));

    /// <summary>The world is made: ready for turn 0.</summary>
    /// <param name="request">The match.</param>
    /// <returns>A task that completes when the call is handled.</returns>
    public Task MatchReady(MatchReadyRequest request) => OperationResults.Check(matches.Ready(Caller().Id, request.MatchId));

    /// <summary>A command for the next turn of the caller's match.</summary>
    /// <param name="request">The match and the command.</param>
    public void SubmitCommand(SubmitCommandRequest request) =>
        OperationResults.Check(matches.Submit(Caller().Id, request.MatchId, request.Command));

    /// <summary>The caller's world checksum after a checksum tick.</summary>
    /// <param name="report">The match, the tick and the checksum.</param>
    /// <returns>A task that completes when the call is handled.</returns>
    public Task ReportChecksum(ChecksumReport report) =>
        OperationResults.Check(matches.ReportChecksum(Caller().Id, report.MatchId, report.Tick, report.Checksum));

    /// <summary>The caller quits their match.</summary>
    /// <param name="request">The match.</param>
    /// <returns>A task that completes when the others are told.</returns>
    public Task LeaveMatch(LeaveMatchRequest request) => matches.Leave(Caller().Id, request.MatchId);

    /// <summary>Takes a closed connection's player out of their lobby and ends their match.</summary>
    /// <param name="exception">Why the connection closed, if it failed.</param>
    /// <returns>A task that completes when the other players are told.</returns>
    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        if (players.Remove(Context.ConnectionId) is { } player)
        {
            await lobbies.Leave(player.Id);
            await matches.PlayerGone(player.Id, PlayerLeftReason.Disconnected);
        }
        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>The calling player; a call before <c>Hello</c> is refused.</summary>
    private Player Caller() => players.Find(Context.ConnectionId) ?? throw new HubException(OperationErrors.HelloFirst.Code);
}
