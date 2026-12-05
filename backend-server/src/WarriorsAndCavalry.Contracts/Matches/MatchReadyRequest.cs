namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>A client has made the match's world and is ready for turn 0.</summary>
/// <param name="MatchId">The match.</param>
public sealed record MatchReadyRequest(Guid MatchId);
