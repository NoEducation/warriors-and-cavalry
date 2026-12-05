namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>
/// One closed turn, sent to every player of the match: every command received since the last turn closed, in arrival
/// order. Sent even when empty: an empty turn is what lets the clients run on.
/// </summary>
/// <param name="MatchId">The match.</param>
/// <param name="Number">The turn's number: 0, 1, 2, … without gaps.</param>
/// <param name="Commands">The turn's commands, in the order to apply them.</param>
public sealed record Turn(Guid MatchId, int Number, IReadOnlyList<TurnCommand> Commands);
