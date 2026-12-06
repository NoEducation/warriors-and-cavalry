namespace WarriorsAndCavalry.Shared.Results;

/// <summary>
/// An expected "no" (a full lobby, a command outside a running match): a value, not an exception, since it is part of
/// normal play. The hub turns it into a <c>HubException</c> whose message is <see cref="Code"/>. The known codes are in
/// <see cref="OperationErrors"/> and listed in <c>docs/multiplayer-protocol.md</c>.
/// </summary>
/// <param name="Code">A short, stable code the client maps to a sentence.</param>
public sealed record OperationError(string Code);
