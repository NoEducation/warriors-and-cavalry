using System.ComponentModel.DataAnnotations;

namespace WarriorsAndCavalry.Matches.Domain;

/// <summary>
/// How matches are paced and limited: the <c>Matches</c> section of <c>appsettings.json</c>, validated at start.
/// The lockstep numbers are sent to the clients in <c>MatchStart</c>; see <c>docs/multiplayer-protocol.md</c>.
/// </summary>
public sealed class MatchOptions
{
    /// <summary>The configuration section the options are read from.</summary>
    public const string Section = "Matches";

    /// <summary>One simulation tick in milliseconds; must equal the game's <c>1000 / TICKS_PER_SECOND</c>.</summary>
    [Range(1, 1000)]
    public int TickMilliseconds { get; set; } = 100;

    /// <summary>Simulation ticks per turn (T).</summary>
    [Range(1, 100)]
    public int TicksPerTurn { get; set; } = 2;

    /// <summary>Turns between a turn closing and its commands taking effect (D).</summary>
    [Range(0, 100)]
    public int InputDelayTurns { get; set; } = 2;

    /// <summary>Turns between checksum reports.</summary>
    [Range(1, 1000)]
    public int ChecksumEveryTurns { get; set; } = 10;

    /// <summary>Seconds a match may wait for its players to be ready before it is aborted.</summary>
    [Range(1, 3600)]
    public int ReadyTimeoutSeconds { get; set; } = 60;

    /// <summary>Largest command accepted, in bytes of its JSON.</summary>
    [Range(1, 1_000_000)]
    public int MaxCommandBytes { get; set; } = 4096;

    /// <summary>Most commands accepted from one player in one turn.</summary>
    [Range(1, 10_000)]
    public int MaxCommandsPerTurn { get; set; } = 50;

    /// <summary>
    /// Turns a checksum tick waits for every player's report (300 turns: 60 s); a tick still missing a report when another
    /// player has reported this much later ends the match as <c>ChecksumStalled</c>.
    /// </summary>
    [Range(1, 100_000)]
    public int ChecksumWindowTurns { get; set; } = 300;

    /// <summary>How long one turn lasts.</summary>
    public TimeSpan TurnLength => TimeSpan.FromMilliseconds(TickMilliseconds * TicksPerTurn);
}
