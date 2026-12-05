namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>The names of the hub's connection groups.</summary>
internal static class HubGroups
{
    /// <summary>Connections looking at the lobby list: they hear <c>LobbiesChanged</c>.</summary>
    public const string LobbyBrowser = "lobby-browser";
}
