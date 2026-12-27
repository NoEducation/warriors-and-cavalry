namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>Sent to the other players when one leaves or loses their connection.</summary>
/// <param name="MatchId">The match.</param>
/// <param name="Slot">The slot of the player who is gone.</param>
/// <param name="Reason">Why they are gone.</param>
/// <param name="Over">
/// True when the match is over with them: nobody of another team is left. False when the others play on; a later turn
/// then carries the <c>resign</c> command that takes the player's castle out of every world.
/// </param>
public sealed record PlayerLeftNotice(Guid MatchId, int Slot, PlayerLeftReason Reason, bool Over);
