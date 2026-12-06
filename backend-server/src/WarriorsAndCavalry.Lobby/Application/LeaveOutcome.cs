using WarriorsAndCavalry.Lobby.Domain;
using WarriorsAndCavalry.Shared.Players;

namespace WarriorsAndCavalry.Lobby.Application;

/// <summary>What leaving a lobby changed: who is still there, and whether the lobby closed or what it looks like now.</summary>
/// <param name="Lobby">The lobby left.</param>
/// <param name="Remaining">The members still in it (to tell).</param>
/// <param name="Closed">True when the host left, which closes the lobby.</param>
internal sealed record LeaveOutcome(LobbyRoom Lobby, IReadOnlyList<PlayerId> Remaining, bool Closed);
