using System.Text.Json;

namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>One command of a turn, stamped with the slot of the player who sent it.</summary>
/// <param name="Slot">The sender's slot.</param>
/// <param name="Command">The command, unchanged from <see cref="SubmitCommandRequest.Command"/>.</param>
public sealed record TurnCommand(int Slot, JsonElement Command);
