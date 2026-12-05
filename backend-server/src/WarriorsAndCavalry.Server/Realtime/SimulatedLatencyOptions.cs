using System.ComponentModel.DataAnnotations;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// Delay added to every message to and from each client, to play two tabs as if across the internet: the
/// <c>Realtime:SimulatedLatency</c> section. Honoured only in Development; 0 (the default) is off.
/// </summary>
public sealed class SimulatedLatencyOptions
{
    /// <summary>The configuration section the options are read from.</summary>
    public const string Section = "Realtime:SimulatedLatency";

    /// <summary>The delay each way, in milliseconds.</summary>
    [Range(0, 5000)]
    public int Milliseconds { get; set; }

    /// <summary>Up to this much is added to or taken from each delay, at random, in milliseconds.</summary>
    [Range(0, 5000)]
    public int JitterMilliseconds { get; set; }
}
