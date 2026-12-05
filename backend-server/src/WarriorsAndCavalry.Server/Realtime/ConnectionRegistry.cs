using System.Collections.Concurrent;
using WarriorsAndCavalry.Server.Players;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// Which player each hub connection is, and back: filled by <c>Hello</c>, emptied when the connection closes.
/// Thread-safe. In this version a player is a connection.
/// </summary>
public sealed class ConnectionRegistry
{
    /// <summary>The longest display name kept; longer names are cut.</summary>
    public const int MaxDisplayNameLength = 32;

    /// <summary>The longest build id kept; longer ones are cut.</summary>
    public const int MaxBuildIdLength = 64;

    private readonly ConcurrentDictionary<string, Player> byConnection = new();
    private readonly ConcurrentDictionary<PlayerId, string> byPlayer = new();

    /// <summary>
    /// The player of <paramref name="connectionId"/>: a new one on the first call, the same id with the new name and
    /// build on a later one. A blank name becomes "Player", a blank build "unknown".
    /// </summary>
    /// <param name="connectionId">The SignalR connection id.</param>
    /// <param name="displayName">The name the client sent.</param>
    /// <param name="buildId">The build the client sent.</param>
    /// <returns>The player.</returns>
    public Player Register(string connectionId, string? displayName, string? buildId)
    {
        var name = Clean(displayName);
        var build = string.IsNullOrWhiteSpace(buildId) ? "unknown" : buildId.Trim();
        if (build.Length > MaxBuildIdLength) build = build[..MaxBuildIdLength];
        var player = byConnection.AddOrUpdate(
            connectionId,
            _ => new Player(PlayerId.New(), name, build),
            (_, existing) => existing with { DisplayName = name, BuildId = build });
        byPlayer[player.Id] = connectionId;
        return player;
    }

    /// <summary>The player of <paramref name="connectionId"/>, or null before <c>Hello</c>.</summary>
    /// <param name="connectionId">The SignalR connection id.</param>
    /// <returns>The player, or null.</returns>
    public Player? Find(string connectionId) => byConnection.GetValueOrDefault(connectionId);

    /// <summary>The connection of <paramref name="player"/>, or null when it has closed.</summary>
    /// <param name="player">The player.</param>
    /// <returns>The connection id, or null.</returns>
    public string? ConnectionOf(PlayerId player) => byPlayer.GetValueOrDefault(player);

    /// <summary>Forgets <paramref name="connectionId"/>; the player it was, or null when it never said <c>Hello</c>.</summary>
    /// <param name="connectionId">The SignalR connection id.</param>
    /// <returns>The player, or null.</returns>
    public Player? Remove(string connectionId)
    {
        if (!byConnection.TryRemove(connectionId, out var player)) return null;
        byPlayer.TryRemove(player.Id, out _);
        return player;
    }

    private static string Clean(string? displayName)
    {
        var name = (displayName ?? "").Trim();
        if (name.Length == 0) return "Player";
        return name.Length > MaxDisplayNameLength ? name[..MaxDisplayNameLength] : name;
    }
}
