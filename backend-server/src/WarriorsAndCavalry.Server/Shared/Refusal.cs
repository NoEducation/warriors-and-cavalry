namespace WarriorsAndCavalry.Server.Shared;

/// <summary>
/// An expected "no" from a feature (a full lobby, a command outside a running match): a value, not an exception, since
/// it is part of normal play. The hub turns it into a <c>HubException</c> whose message is <see cref="Code"/>; the codes
/// are listed in <c>docs/multiplayer-protocol.md</c>.
/// </summary>
/// <param name="Code">A short, stable code the client maps to a sentence.</param>
public sealed record Refusal(string Code)
{
    /// <summary>A call other than Ping or Hello before Hello.</summary>
    public static Refusal HelloFirst { get; } = new("HelloFirst");

    /// <summary>No such match, or the caller is not one of its players.</summary>
    public static Refusal NotInMatch { get; } = new("NotInMatch");

    /// <summary>A command or checksum while the match is not running.</summary>
    public static Refusal MatchNotRunning { get; } = new("MatchNotRunning");

    /// <summary>A command larger than the match allows.</summary>
    public static Refusal CommandTooLarge { get; } = new("CommandTooLarge");

    /// <summary>More commands from one player in one turn than the match allows.</summary>
    public static Refusal TooManyCommands { get; } = new("TooManyCommands");

    /// <summary>A checksum for a tick that is not a checksum tick.</summary>
    public static Refusal BadChecksumTick { get; } = new("BadChecksumTick");

    /// <summary>Asking for a match while already waiting for one or playing one.</summary>
    public static Refusal AlreadyInMatch { get; } = new("AlreadyInMatch");
}
