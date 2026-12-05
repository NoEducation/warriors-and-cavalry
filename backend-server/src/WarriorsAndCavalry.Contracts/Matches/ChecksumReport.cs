namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>A client's world checksum after a checksum tick, compared with the other players'.</summary>
/// <param name="MatchId">The match.</param>
/// <param name="Tick">The world's tick count when the checksum was taken.</param>
/// <param name="Checksum">The world checksum (an unsigned 32-bit number).</param>
public sealed record ChecksumReport(Guid MatchId, int Tick, uint Checksum);
