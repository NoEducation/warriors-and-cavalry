using System.ComponentModel.DataAnnotations;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// How many hub connections the server takes, counted when they say <c>Hello</c>: the <c>Realtime</c> section. The
/// address is the client's as forwarded by the proxy (<c>ASPNETCORE_FORWARDEDHEADERS_ENABLED</c>), so players behind
/// one router share it.
/// </summary>
public sealed class ConnectionLimitsOptions
{
    /// <summary>The configuration section the options are read from.</summary>
    public const string Section = "Realtime";

    /// <summary>The most connections one address may have; past it <c>Hello</c> answers <c>TooManyConnections</c>.</summary>
    [Range(1, 1000)]
    public int MaxConnectionsPerIp { get; set; } = 8;

    /// <summary>The most connections in total; past it <c>Hello</c> answers <c>ServerFull</c>.</summary>
    [Range(1, 100_000)]
    public int MaxConnections { get; set; } = 500;
}
