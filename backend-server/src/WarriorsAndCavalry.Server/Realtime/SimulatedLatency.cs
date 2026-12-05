using Microsoft.Extensions.Options;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>Whether messages are delayed (Development with a delay set), and the delay for the next one.</summary>
/// <param name="active">True when messages are delayed.</param>
/// <param name="nextDelayMilliseconds">The delay for the next message, each call a new one.</param>
internal sealed class SimulatedLatency(bool active, Func<int> nextDelayMilliseconds)
{
    /// <summary>True when messages are delayed.</summary>
    public bool Active { get; } = active;

    /// <summary>The delay for the next message.</summary>
    public TimeSpan NextDelay() => TimeSpan.FromMilliseconds(Math.Max(0, nextDelayMilliseconds()));

    /// <summary>
    /// The latency <paramref name="options"/> ask for: active only in Development with a delay set; set elsewhere, it is
    /// ignored with a warning. Each delay is the setting plus a uniform jitter in ±<c>JitterMilliseconds</c>.
    /// </summary>
    public static SimulatedLatency From(IOptions<SimulatedLatencyOptions> options, IHostEnvironment environment, ILogger log)
    {
        var (delay, jitter) = (options.Value.Milliseconds, options.Value.JitterMilliseconds);
        if (delay == 0 && jitter == 0) return new SimulatedLatency(false, () => 0);
        if (!environment.IsDevelopment())
        {
            log.LogWarning("Simulated latency is set but ignored outside Development");
            return new SimulatedLatency(false, () => 0);
        }
        log.LogInformation("Simulated latency on: {Milliseconds} ms ± {Jitter} ms each way", delay, jitter);
        return new SimulatedLatency(true, () => delay + Random.Shared.Next(-jitter, jitter + 1));
    }
}
