namespace WarriorsAndCavalry.Server.Matches;

/// <summary>Where a match is in its life.</summary>
public enum MatchPhase
{
    /// <summary>Made; waiting for every player to make the world and say they are ready.</summary>
    WaitingForReady,

    /// <summary>Every player is ready; the turn clock closes its turns.</summary>
    Running,

    /// <summary>Over (a desync, a player gone, a ready timeout); nothing more is accepted or sent.</summary>
    Ended,
}
