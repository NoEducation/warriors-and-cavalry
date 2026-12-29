namespace WarriorsAndCavalry.Shared.Results;

/// <summary>
/// Every <see cref="OperationError"/> the server gives. Each code is part of the protocol: never change one, add new
/// ones to <c>docs/multiplayer-protocol.md</c> as well.
/// </summary>
public static class OperationErrors
{
    /// <summary>A call other than Ping or Hello before Hello.</summary>
    public static OperationError HelloFirst { get; } = new("HelloFirst");

    /// <summary>No such match, or the caller is not one of its players.</summary>
    public static OperationError NotInMatch { get; } = new("NotInMatch");

    /// <summary>A command or checksum while the match is not running.</summary>
    public static OperationError MatchNotRunning { get; } = new("MatchNotRunning");

    /// <summary>A command larger than the match allows.</summary>
    public static OperationError CommandTooLarge { get; } = new("CommandTooLarge");

    /// <summary>More commands from one player in one turn than the match allows.</summary>
    public static OperationError TooManyCommands { get; } = new("TooManyCommands");

    /// <summary>A checksum for a tick that is not a checksum tick.</summary>
    public static OperationError BadChecksumTick { get; } = new("BadChecksumTick");

    /// <summary>Creating or joining a lobby while playing a match.</summary>
    public static OperationError AlreadyInMatch { get; } = new("AlreadyInMatch");

    /// <summary>Creating or joining a lobby while in one.</summary>
    public static OperationError AlreadyInLobby { get; } = new("AlreadyInLobby");

    /// <summary>Joining a lobby whose every slot is taken.</summary>
    public static OperationError LobbyFull { get; } = new("LobbyFull");

    /// <summary>Joining a lobby that closed or started, or starting without being in a lobby.</summary>
    public static OperationError LobbyGone { get; } = new("LobbyGone");

    /// <summary>Starting a match, adding a computer or changing the map by a lobby member who is not its host.</summary>
    public static OperationError NotHost { get; } = new("NotHost");

    /// <summary>Changing a lobby seat that is not the caller's to change, or that does not exist.</summary>
    public static OperationError NotYourSeat { get; } = new("NotYourSeat");

    /// <summary>Moving to a castle site another player, person or computer, holds, or that the map does not have.</summary>
    public static OperationError SiteTaken { get; } = new("SiteTaken");

    /// <summary>Choosing a map with fewer castle sites than the lobby has people, or than two.</summary>
    public static OperationError MapTooSmall { get; } = new("MapTooSmall");

    /// <summary>Starting a match in which everyone is on one team.</summary>
    public static OperationError OneTeamOnly { get; } = new("OneTeamOnly");

    /// <summary>Starting a match with fewer than two players, computers included.</summary>
    public static OperationError NotEnoughPlayers { get; } = new("NotEnoughPlayers");

    /// <summary>Joining a lobby whose host runs another build of the game.</summary>
    public static OperationError BuildMismatch { get; } = new("BuildMismatch");

    /// <summary>The server failed while handling the call; the connection is then closed.</summary>
    public static OperationError ServerError { get; } = new("ServerError");

    /// <summary>Creating, joining or starting while the server drains before an update.</summary>
    public static OperationError ServerDraining { get; } = new("ServerDraining");

    /// <summary>A connection or a lobby over the server's total limit.</summary>
    public static OperationError ServerFull { get; } = new("ServerFull");

    /// <summary>A Hello from an address that already has the most connections allowed.</summary>
    public static OperationError TooManyConnections { get; } = new("TooManyConnections");
}
