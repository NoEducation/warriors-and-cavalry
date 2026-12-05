using Microsoft.AspNetCore.SignalR;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Contracts.Realtime;
using WarriorsAndCavalry.Server.Matches;
using WarriorsAndCavalry.Server.Players;
using WarriorsAndCavalry.Server.QuickMatch;
using WarriorsAndCavalry.Server.Shared;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// The SignalR hub game clients connect to, at <see cref="Path"/>. Thin: each method finds the calling player, calls
/// one feature, and turns a refusal into a <see cref="HubException"/>. The methods are listed in
/// <c>docs/multiplayer-protocol.md</c>.
/// </summary>
/// <param name="clock">The server clock, stamped on pongs.</param>
/// <param name="players">Which player each connection is.</param>
/// <param name="matches">Running matches.</param>
/// <param name="quickMatch">The temporary quick match queue.</param>
public sealed class GameHub(
    TimeProvider clock,
    ConnectionRegistry players,
    IMatchService matches,
    IQuickMatchService quickMatch) : Hub<IGameClient>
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
    /// The first call after connecting: checks the protocol version and makes the connection a player. Refused with
    /// <c>ProtocolMismatch:N</c> (N the server's version) when the versions differ.
    /// </summary>
    /// <param name="hello">The client's version and name.</param>
    /// <returns>The player's id.</returns>
    public HelloResult Hello(ClientHello hello)
    {
        if (hello.ProtocolVersion != ProtocolVersion.Current)
            throw new HubException($"ProtocolMismatch:{ProtocolVersion.Current}");
        return new HelloResult(players.Register(Context.ConnectionId, hello.DisplayName).Id.Value);
    }

    /// <summary>Waits for an opponent; <c>MatchStarting</c> follows once one is found.</summary>
    /// <returns>A task that completes when the player is queued (or the match made).</returns>
    public Task JoinQuickMatch() => Refusals.Check(quickMatch.Join(Caller()));

    /// <summary>Stops waiting for an opponent.</summary>
    public void LeaveQuickMatch() => quickMatch.Leave(Caller().Id);

    /// <summary>The world is made: ready for turn 0.</summary>
    /// <param name="request">The match.</param>
    /// <returns>A task that completes when the call is handled.</returns>
    public Task MatchReady(MatchReadyRequest request) => Refusals.Check(matches.Ready(Caller().Id, request.MatchId));

    /// <summary>A command for the next turn of the caller's match.</summary>
    /// <param name="request">The match and the command.</param>
    public void SubmitCommand(SubmitCommandRequest request) =>
        Refusals.Check(matches.Submit(Caller().Id, request.MatchId, request.Command));

    /// <summary>The caller's world checksum after a checksum tick.</summary>
    /// <param name="report">The match, the tick and the checksum.</param>
    /// <returns>A task that completes when the call is handled.</returns>
    public Task ReportChecksum(ChecksumReport report) =>
        Refusals.Check(matches.ReportChecksum(Caller().Id, report.MatchId, report.Tick, report.Checksum));

    /// <summary>The caller quits their match.</summary>
    /// <param name="request">The match.</param>
    /// <returns>A task that completes when the others are told.</returns>
    public Task LeaveMatch(LeaveMatchRequest request) => matches.Leave(Caller().Id, request.MatchId);

    /// <summary>Takes a closed connection's player out of the queue and ends their match.</summary>
    /// <param name="exception">Why the connection closed, if it failed.</param>
    /// <returns>A task that completes when the other players are told.</returns>
    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        if (players.Remove(Context.ConnectionId) is { } player)
        {
            quickMatch.Leave(player.Id);
            await matches.PlayerGone(player.Id, PlayerLeftReason.Disconnected);
        }
        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>The calling player; a call before <c>Hello</c> is refused.</summary>
    private Player Caller() => players.Find(Context.ConnectionId) ?? throw new HubException(Refusal.HelloFirst.Code);
}
