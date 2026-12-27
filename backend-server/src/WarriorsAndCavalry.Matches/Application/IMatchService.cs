using System.Text.Json;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Matches.Domain;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Matches.Application;

/// <summary>
/// Running matches: what the hub, the lobby (which makes matches) and the turn clock call. Speaks in
/// player ids; an expected "no" comes back as a <see cref="OperationResult"/>.
/// </summary>
public interface IMatchService
{
    /// <summary>Makes a match on <paramref name="seed"/>'s world and sends each player their <c>MatchStarting</c>.</summary>
    /// <param name="seed">The map seed.</param>
    /// <param name="seats">The people, with their slots and teams.</param>
    /// <param name="computers">The computer players, which every client plays itself.</param>
    /// <returns>The new match's id.</returns>
    Task<Guid> Create(uint seed, IReadOnlyList<MatchSeat> seats, IReadOnlyList<MatchComputer> computers);

    /// <summary>True while <paramref name="player"/> is in a match that has not been forgotten.</summary>
    /// <param name="player">The player.</param>
    /// <returns>Whether they are in a match.</returns>
    bool IsPlaying(PlayerId player);

    /// <summary>Marks <paramref name="player"/> ready; when every player is, the match runs and turn 0 is sent at once.</summary>
    /// <param name="player">The calling player.</param>
    /// <param name="matchId">Their match.</param>
    /// <returns>Success, or why not.</returns>
    Task<OperationResult> Ready(PlayerId player, Guid matchId);

    /// <summary>Adds <paramref name="player"/>'s command to the next turn of their running match.</summary>
    /// <param name="player">The calling player.</param>
    /// <param name="matchId">Their match.</param>
    /// <param name="command">The command, opaque to the server.</param>
    /// <returns>Success, or why not.</returns>
    OperationResult Submit(PlayerId player, Guid matchId, JsonElement command);

    /// <summary>Takes a checksum; when the players' checksums for a tick differ, tells them all and ends the match.</summary>
    /// <param name="player">The calling player.</param>
    /// <param name="matchId">Their match.</param>
    /// <param name="tick">The tick the checksum was taken after.</param>
    /// <param name="checksum">The world checksum.</param>
    /// <returns>Success, or why not.</returns>
    Task<OperationResult> ReportChecksum(PlayerId player, Guid matchId, int tick, uint checksum);

    /// <summary>
    /// Takes <paramref name="player"/> out of their match <paramref name="matchId"/>, telling the others; ends it when
    /// nobody of another team is left.
    /// </summary>
    /// <param name="player">The calling player.</param>
    /// <param name="matchId">Their match.</param>
    /// <returns>A task that completes when the others are told.</returns>
    Task Leave(PlayerId player, Guid matchId);

    /// <summary>Like <see cref="Leave"/>, for whatever match <paramref name="player"/> is in. Call when a connection closes.</summary>
    /// <param name="player">The player who is gone.</param>
    /// <param name="reason">Why.</param>
    /// <returns>A task that completes when the others are told.</returns>
    Task PlayerGone(PlayerId player, PlayerLeftReason reason);

    /// <summary>The turn clock's beat: closes and sends every running match's due turns, aborts matches never ready.</summary>
    /// <returns>A task that completes when every turn is sent.</returns>
    Task CloseDueTurns();

    /// <summary>Every match held, for the development endpoint.</summary>
    /// <returns>A snapshot per match.</returns>
    IReadOnlyList<MatchSnapshot> Describe();
}
