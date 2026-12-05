namespace WarriorsAndCavalry.Server.Players;

/// <summary>A player as every feature knows them: their id and the name they go by.</summary>
/// <param name="Id">The player's id.</param>
/// <param name="DisplayName">The name shown to the other players.</param>
public sealed record Player(PlayerId Id, string DisplayName);
