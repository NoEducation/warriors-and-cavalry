using System.ComponentModel.DataAnnotations;

namespace WarriorsAndCavalry.Lobby.Application;

/// <summary>How lobbies are sized: the <c>Lobby</c> section of <c>appsettings.json</c>, validated at start.</summary>
public sealed class LobbyOptions
{
    /// <summary>The configuration section the options are read from.</summary>
    public const string Section = "Lobby";

    /// <summary>The longest lobby name kept; longer names are cut.</summary>
    public const int MaxNameLength = 40;

    /// <summary>Players per lobby: the match is played by exactly this many. Two only, until matches have more slots.</summary>
    [Range(2, 2)]
    public int Capacity { get; set; } = 2;
}
