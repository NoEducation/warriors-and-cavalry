using WarriorsAndCavalry.Contracts.Matches;

namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>The host adds, changes or removes a computer player.</summary>
/// <param name="Row">An empty row, or a computer's.</param>
/// <param name="Level">How well the computer plays; null removes it.</param>
public sealed record SetComputerRequest(int Row, ComputerLevel? Level);
