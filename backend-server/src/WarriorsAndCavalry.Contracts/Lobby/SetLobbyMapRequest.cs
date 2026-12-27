namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>The host chooses another map.</summary>
/// <param name="Seed">The map seed (an unsigned 32-bit number).</param>
/// <param name="Capacity">How many castle sites the map has, as the host's game worked out; the server makes no maps.</param>
public sealed record SetLobbyMapRequest(uint Seed, int Capacity);
