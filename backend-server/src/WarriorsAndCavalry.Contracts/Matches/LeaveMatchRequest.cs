namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>The player quits the match; the others are told with a <see cref="PlayerLeftNotice"/>.</summary>
/// <param name="MatchId">The match.</param>
public sealed record LeaveMatchRequest(Guid MatchId);
