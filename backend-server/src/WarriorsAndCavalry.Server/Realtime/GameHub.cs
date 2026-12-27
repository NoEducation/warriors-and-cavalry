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
/// one feature, and returns its <see cref="OperationResult"/>; <see cref="HubResultFilter"/> puts it on the wire as a
/// <c>HubResult</c> and handles unexpected failures. The methods are listed in <c>docs/multiplayer-protocol.md</c>.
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
    /// <returns>The player's id; or <c>ServerFull</c> or <c>TooManyConnections</c> for a new connection past a limit.</returns>
    public OperationResult<HelloResult> Hello(ClientHello hello)
    {
        if (hello.ProtocolVersion != ProtocolVersion.Current)
            throw new HubException($"ProtocolMismatch:{ProtocolVersion.Current}");
        var address = Context.GetHttpContext()?.Connection.RemoteIpAddress;
        var player = players.Register(Context.ConnectionId, hello.DisplayName, hello.BuildId, address);
        return player.Success ? new HelloResult(player.Value!.Id.Value) : player.Error;
    }

    /// <summary>The open lobbies; the caller then hears <c>LobbiesChanged</c> until they create or join one.</summary>
    /// <returns>One summary per lobby, oldest first; or <c>HelloFirst</c>.</returns>
    public async Task<OperationResult<IReadOnlyList<LobbySummary>>> ListLobbies()
    {
        if (Caller().Error is { } error) return error;
        await Groups.AddToGroupAsync(Context.ConnectionId, HubGroups.LobbyBrowser);
        return OperationResult<IReadOnlyList<LobbySummary>>.Ok(lobbies.List());
    }

    /// <summary>Opens a lobby with the caller as its host.</summary>
    /// <param name="request">The lobby's name and seed.</param>
    /// <returns>The lobby, or why not.</returns>
    public async Task<OperationResult<LobbyView>> CreateLobby(CreateLobbyRequest request)
    {
        var caller = Caller();
        if (!caller.Success) return caller.Error;
        return await LeaveBrowser(await lobbies.Create(caller.Value!, request.Name, request.Seed));
    }

    /// <summary>Joins an open lobby.</summary>
    /// <param name="request">The lobby.</param>
    /// <returns>The lobby, or why not.</returns>
    public async Task<OperationResult<LobbyView>> JoinLobby(JoinLobbyRequest request)
    {
        var caller = Caller();
        if (!caller.Success) return caller.Error;
        return await LeaveBrowser(await lobbies.Join(caller.Value!, request.LobbyId));
    }

    /// <summary>Leaves the caller's lobby; the host leaving closes it.</summary>
    /// <returns>Done once the others are told, or <c>HelloFirst</c>.</returns>
    public async Task<OperationResult> LeaveLobby()
    {
        var caller = Caller();
        if (!caller.Success) return caller.Error;
        await lobbies.Leave(caller.Value!.Id);
        return OperationResult.Ok();
    }

    /// <summary>Moves the caller, or for the host a computer, to a castle site; <c>LobbyUpdated</c> follows for every member.</summary>
    /// <param name="request">Whose row, and the site.</param>
    /// <returns>Done, or why not.</returns>
    public async Task<OperationResult> MoveSeat(MoveSeatRequest request)
    {
        var caller = Caller();
        return caller.Success ? await lobbies.Move(caller.Value!.Id, request) : caller.Error;
    }

    /// <summary>Puts the caller, or for the host a computer, in a team; <c>LobbyUpdated</c> follows for every member.</summary>
    /// <param name="request">Whose row, and the team.</param>
    /// <returns>Done, or why not.</returns>
    public async Task<OperationResult> SetTeam(SetTeamRequest request)
    {
        var caller = Caller();
        return caller.Success ? await lobbies.SetTeam(caller.Value!.Id, request) : caller.Error;
    }

    /// <summary>The host adds, changes or removes a computer; <c>LobbyUpdated</c> follows for every member.</summary>
    /// <param name="request">The row, and the level or null.</param>
    /// <returns>Done, or why not.</returns>
    public async Task<OperationResult> SetComputer(SetComputerRequest request)
    {
        var caller = Caller();
        return caller.Success ? await lobbies.SetComputer(caller.Value!.Id, request) : caller.Error;
    }

    /// <summary>The host chooses another map; <c>LobbyUpdated</c> follows for every member.</summary>
    /// <param name="request">The seed, and how many castle sites its map has.</param>
    /// <returns>Done, or why not.</returns>
    public async Task<OperationResult> SetLobbyMap(SetLobbyMapRequest request)
    {
        var caller = Caller();
        return caller.Success ? await lobbies.SetMap(caller.Value!.Id, request) : caller.Error;
    }

    /// <summary>The host starts the match of their lobby; <c>MatchStarting</c> follows for every member.</summary>
    /// <returns>Done once the match is made, or why not.</returns>
    public async Task<OperationResult> StartMatch()
    {
        var caller = Caller();
        return caller.Success ? await lobbies.Start(caller.Value!.Id) : caller.Error;
    }

    /// <summary>The world is made: ready for turn 0.</summary>
    /// <param name="request">The match.</param>
    /// <returns>Done, or why not.</returns>
    public async Task<OperationResult> MatchReady(MatchReadyRequest request)
    {
        var caller = Caller();
        return caller.Success ? await matches.Ready(caller.Value!.Id, request.MatchId) : caller.Error;
    }

    /// <summary>A command for the next turn of the caller's match.</summary>
    /// <param name="request">The match and the command.</param>
    /// <returns>Done, or why not.</returns>
    public OperationResult SubmitCommand(SubmitCommandRequest request)
    {
        var caller = Caller();
        return caller.Success ? matches.Submit(caller.Value!.Id, request.MatchId, request.Command) : caller.Error;
    }

    /// <summary>The caller's world checksum after a checksum tick.</summary>
    /// <param name="report">The match, the tick and the checksum.</param>
    /// <returns>Done, or why not.</returns>
    public async Task<OperationResult> ReportChecksum(ChecksumReport report)
    {
        var caller = Caller();
        return caller.Success
            ? await matches.ReportChecksum(caller.Value!.Id, report.MatchId, report.Tick, report.Checksum)
            : caller.Error;
    }

    /// <summary>The caller quits their match.</summary>
    /// <param name="request">The match.</param>
    /// <returns>Done once the others are told, or <c>HelloFirst</c>.</returns>
    public async Task<OperationResult> LeaveMatch(LeaveMatchRequest request)
    {
        var caller = Caller();
        if (!caller.Success) return caller.Error;
        await matches.Leave(caller.Value!.Id, request.MatchId);
        return OperationResult.Ok();
    }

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

    /// <summary>The calling player; <c>HelloFirst</c> before <c>Hello</c>.</summary>
    private OperationResult<Player> Caller() =>
        players.Find(Context.ConnectionId) is { } player ? player : OperationErrors.HelloFirst;

    /// <summary>Takes the caller out of the lobby browser group once <paramref name="joined"/> succeeded.</summary>
    private async Task<OperationResult<LobbyView>> LeaveBrowser(OperationResult<LobbyView> joined)
    {
        if (joined.Success) await Groups.RemoveFromGroupAsync(Context.ConnectionId, HubGroups.LobbyBrowser);
        return joined;
    }
}
