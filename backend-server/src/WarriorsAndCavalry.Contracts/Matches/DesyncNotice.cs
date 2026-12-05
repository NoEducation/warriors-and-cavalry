namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>
/// Sent to every player when their checksums for one tick differ: the worlds have drifted apart and the match is over.
/// </summary>
/// <param name="MatchId">The match.</param>
/// <param name="Tick">The tick whose checksums differ.</param>
/// <param name="Checksums">What each slot reported for it.</param>
public sealed record DesyncNotice(Guid MatchId, int Tick, IReadOnlyList<SlotChecksum> Checksums);
