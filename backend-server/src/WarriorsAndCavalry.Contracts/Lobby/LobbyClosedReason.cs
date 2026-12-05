using System.Text.Json.Serialization;

namespace WarriorsAndCavalry.Contracts.Lobby;

/// <summary>Why a lobby closed without starting; written as <c>"hostLeft"</c>.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<LobbyClosedReason>))]
public enum LobbyClosedReason
{
    /// <summary>The host left the lobby or lost their connection.</summary>
    [JsonStringEnumMemberName("hostLeft")]
    HostLeft,
}
