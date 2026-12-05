using WarriorsAndCavalry.Server.Players;
using WarriorsAndCavalry.Server.Shared;

namespace WarriorsAndCavalry.Server.QuickMatch;

/// <summary>
/// The temporary way into a match until the lobby exists: the first two waiting players are paired on a random seed.
/// </summary>
public interface IQuickMatchService
{
    /// <summary>
    /// Puts <paramref name="player"/> in the queue; when they are the second waiting player, makes the match (each player
    /// is sent <c>MatchStarting</c>). Refused while already waiting or playing.
    /// </summary>
    /// <param name="player">The calling player.</param>
    /// <returns>Null, or why not.</returns>
    Task<Refusal?> Join(Player player);

    /// <summary>Takes <paramref name="player"/> out of the queue; nothing when they are not in it.</summary>
    /// <param name="player">The player.</param>
    void Leave(PlayerId player);
}
