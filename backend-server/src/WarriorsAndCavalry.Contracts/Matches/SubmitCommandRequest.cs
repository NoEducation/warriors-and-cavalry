using System.Text.Json;

namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>
/// A player's command for the next turn to close. The server never looks inside it; the clients' schemas check it.
/// </summary>
/// <param name="MatchId">The match.</param>
/// <param name="Command">The command, as the game's JSON (at most 4096 bytes).</param>
public sealed record SubmitCommandRequest(Guid MatchId, JsonElement Command);
