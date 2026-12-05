using System.Text.Json.Serialization;

namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>Why a player is gone from a match; written as <c>"left"</c> or <c>"disconnected"</c>.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<PlayerLeftReason>))]
public enum PlayerLeftReason
{
    /// <summary>The player quit the match.</summary>
    [JsonStringEnumMemberName("left")]
    Left,

    /// <summary>The player's connection closed.</summary>
    [JsonStringEnumMemberName("disconnected")]
    Disconnected,
}
