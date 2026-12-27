namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>
/// Sent to each player when a match is made: the world to make, who plays, which slot is theirs and how the lockstep
/// is paced. The client makes the world from <paramref name="Seed"/>, then sends <see cref="MatchReadyRequest"/>.
/// </summary>
/// <param name="MatchId">The match's id, sent back with every match call.</param>
/// <param name="Seed">The map seed (an unsigned 32-bit number).</param>
/// <param name="Players">Every person of the match, by slot.</param>
/// <param name="Computers">Every computer player of the match, by slot.</param>
/// <param name="YourSlot">The slot of the player this message is sent to.</param>
/// <param name="TicksPerTurn">Simulation ticks per turn (T).</param>
/// <param name="InputDelayTurns">Turns between a turn closing and its commands taking effect (D).</param>
/// <param name="ChecksumEveryTurns">Turns between checksum reports.</param>
public sealed record MatchStart(
    Guid MatchId,
    uint Seed,
    IReadOnlyList<MatchPlayer> Players,
    IReadOnlyList<MatchComputer> Computers,
    int YourSlot,
    int TicksPerTurn,
    int InputDelayTurns,
    int ChecksumEveryTurns);
