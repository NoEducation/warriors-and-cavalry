using System.ComponentModel.DataAnnotations;

namespace WarriorsAndCavalry.Lobby.Application;

/// <summary>How lobbies are sized and how many may be open: the <c>Lobby</c> section of <c>appsettings.json</c>, validated at start.</summary>
public sealed class LobbyOptions
{
    /// <summary>The configuration section the options are read from.</summary>
    public const string Section = "Lobby";

    /// <summary>The longest lobby name kept; longer names are cut.</summary>
    public const int MaxNameLength = 40;

    /// <summary>The most players in a lobby, computers included: at most the castle sites the largest maps have.</summary>
    [Range(2, 4)]
    public int Capacity { get; set; } = 4;

    /// <summary>The most lobbies open at once; past it <c>CreateLobby</c> answers <c>ServerFull</c>.</summary>
    [Range(1, 10_000)]
    public int MaxOpenLobbies { get; set; } = 200;
}
