namespace WarriorsAndCavalry.Server.Players;

/// <summary>A player as every feature knows them: their id, the name they go by and the build they run.</summary>
/// <param name="Id">The player's id.</param>
/// <param name="DisplayName">The name shown to the other players.</param>
/// <param name="BuildId">The client's build, from <c>Hello</c>; a lobby admits only its host's build.</param>
public sealed record Player(PlayerId Id, string DisplayName, string BuildId);
