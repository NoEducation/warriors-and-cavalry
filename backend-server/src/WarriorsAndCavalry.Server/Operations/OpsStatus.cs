namespace WarriorsAndCavalry.Server.Operations;

/// <summary>What the server is doing, for the deploy script: whether it drains, and what still runs.</summary>
/// <param name="Draining">True while new lobbies and matches are refused before an update.</param>
/// <param name="OpenLobbies">Lobbies open now.</param>
/// <param name="RunningMatches">Matches made and not yet ended; the deploy waits for 0.</param>
/// <param name="Connections">Hub connections that said Hello and are still open.</param>
public sealed record OpsStatus(bool Draining, int OpenLobbies, int RunningMatches, int Connections);
