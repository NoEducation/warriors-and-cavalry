namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>Sent to every player when the server ends a match that cannot go on, e.g. a player never became ready.</summary>
/// <param name="MatchId">The match.</param>
/// <param name="Reason">A short code saying why, e.g. <c>ReadyTimeout</c>.</param>
public sealed record MatchAbortedNotice(Guid MatchId, string Reason);
