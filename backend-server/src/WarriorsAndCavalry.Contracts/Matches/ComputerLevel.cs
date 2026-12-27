using System.Text.Json.Serialization;

namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>How well a computer player plays; written as <c>"easy"</c>, <c>"medium"</c> or <c>"hard"</c>.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<ComputerLevel>))]
public enum ComputerLevel
{
    /// <summary>Slow to build, attacks in small groups.</summary>
    [JsonStringEnumMemberName("easy")]
    Easy,

    /// <summary>A full castle and steady attacks.</summary>
    [JsonStringEnumMemberName("medium")]
    Medium,

    /// <summary>Fast and walled.</summary>
    [JsonStringEnumMemberName("hard")]
    Hard,
}
