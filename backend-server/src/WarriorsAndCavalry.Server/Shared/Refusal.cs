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

    /// <summary>Creating or joining a lobby while playing a match.</summary>
    public static Refusal AlreadyInMatch { get; } = new("AlreadyInMatch");

    /// <summary>Creating or joining a lobby while in one.</summary>
    public static Refusal AlreadyInLobby { get; } = new("AlreadyInLobby");

    /// <summary>Joining a lobby whose every slot is taken.</summary>
    public static Refusal LobbyFull { get; } = new("LobbyFull");

    /// <summary>Joining a lobby that closed or started, or starting without being in a lobby.</summary>
    public static Refusal LobbyGone { get; } = new("LobbyGone");

    /// <summary>Starting a match by a lobby member who is not its host.</summary>
    public static Refusal NotHost { get; } = new("NotHost");

    /// <summary>Starting a match before the lobby is full.</summary>
    public static Refusal NotEnoughPlayers { get; } = new("NotEnoughPlayers");

    /// <summary>Joining a lobby whose host runs another build of the game.</summary>
    public static Refusal BuildMismatch { get; } = new("BuildMismatch");
}
