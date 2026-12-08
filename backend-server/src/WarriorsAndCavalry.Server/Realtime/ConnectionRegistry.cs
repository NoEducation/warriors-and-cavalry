using System.Collections.Concurrent;
using System.Net;
using Microsoft.Extensions.Options;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// Which player each hub connection is, and back: filled by <c>Hello</c>, emptied when the connection closes.
/// Thread-safe. In this version a player is a connection. A new connection is counted against
/// <see cref="ConnectionLimitsOptions"/>: per address and in total.
/// </summary>
/// <param name="limits">The connection limits.</param>
public sealed class ConnectionRegistry(IOptions<ConnectionLimitsOptions> limits)
{
    /// <summary>The longest display name kept; longer names are cut.</summary>
    public const int MaxDisplayNameLength = 32;

    /// <summary>The longest build id kept; longer ones are cut.</summary>
    public const int MaxBuildIdLength = 64;

    private readonly ConcurrentDictionary<string, Player> byConnection = new();
    private readonly ConcurrentDictionary<PlayerId, string> byPlayer = new();

    // Registering and removing a connection change the counts together; Hello is rare, so one lock is enough.
    private readonly Lock gate = new();
    private readonly Dictionary<string, string> addressOf = new();
    private readonly Dictionary<string, int> perAddress = new();

    /// <summary>The connections that said <c>Hello</c> and are still open.</summary>
    public int Count => byConnection.Count;

    /// <summary>
    /// The player of <paramref name="connectionId"/>: a new one on the first call, the same id with the new name and
    /// build on a later one. A blank name becomes "Player", a blank build "unknown". A new connection is refused with
    /// <c>ServerFull</c> past the total, or <c>TooManyConnections</c> past the limit for its address; a connection
    /// already registered (a rename) is never refused.
    /// </summary>
    /// <param name="connectionId">The SignalR connection id.</param>
    /// <param name="displayName">The name the client sent.</param>
    /// <param name="buildId">The build the client sent.</param>
    /// <param name="address">The client's address; null (unknown) counts as one address.</param>
    /// <returns>The player, or why not.</returns>
    public OperationResult<Player> Register(string connectionId, string? displayName, string? buildId, IPAddress? address)
    {
        var name = Clean(displayName);
        var build = string.IsNullOrWhiteSpace(buildId) ? "unknown" : buildId.Trim();
        if (build.Length > MaxBuildIdLength) build = build[..MaxBuildIdLength];
        lock (gate)
        {
            if (byConnection.TryGetValue(connectionId, out var existing))
            {
                var renamed = existing with { DisplayName = name, BuildId = build };
                byConnection[connectionId] = renamed;
                return renamed;
            }
            if (byConnection.Count >= limits.Value.MaxConnections) return OperationErrors.ServerFull;
            var key = address?.ToString() ?? "";
            var fromAddress = perAddress.GetValueOrDefault(key);
            if (fromAddress >= limits.Value.MaxConnectionsPerIp) return OperationErrors.TooManyConnections;
            var player = new Player(PlayerId.New(), name, build);
            byConnection[connectionId] = player;
            byPlayer[player.Id] = connectionId;
            addressOf[connectionId] = key;
            perAddress[key] = fromAddress + 1;
            return player;
        }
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
        lock (gate)
        {
            if (!byConnection.TryRemove(connectionId, out var player)) return null;
            byPlayer.TryRemove(player.Id, out _);
            if (addressOf.Remove(connectionId, out var key))
            {
                if (perAddress[key] <= 1) perAddress.Remove(key);
                else perAddress[key]--;
            }
            return player;
        }
    }

    private static string Clean(string? displayName)
    {
        var name = (displayName ?? "").Trim();
        if (name.Length == 0) return "Player";
        return name.Length > MaxDisplayNameLength ? name[..MaxDisplayNameLength] : name;
    }
}
