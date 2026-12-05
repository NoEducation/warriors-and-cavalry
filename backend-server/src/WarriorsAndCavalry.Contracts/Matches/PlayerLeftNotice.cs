namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>Sent to the other players when one leaves or loses their connection; the match is over.</summary>
/// <param name="MatchId">The match.</param>
/// <param name="Slot">The slot of the player who is gone.</param>
/// <param name="Reason">Why they are gone.</param>
public sealed record PlayerLeftNotice(Guid MatchId, int Slot, PlayerLeftReason Reason);
