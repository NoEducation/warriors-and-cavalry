using System.Collections.Concurrent;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// Sends each message after a simulated delay, in order per connection (and per group): a message is due at
/// <c>max(now + delay, the previous message's due time)</c>, so jitter never reorders. Sending returns at once; the
/// message goes out later. Development only (see <see cref="SimulatedLatency"/>).
/// </summary>
/// <param name="clientOf">The client proxy of a connection id.</param>
/// <param name="groupOf">The client proxy of a hub group.</param>
/// <param name="latency">The delays.</param>
/// <param name="clock">The clock the delays run on.</param>
/// <param name="log">Where a failed send is logged.</param>
internal sealed class LatencyOutbox(
    Func<string, IGameClient> clientOf,
    Func<string, IGameClient> groupOf,
    SimulatedLatency latency,
    TimeProvider clock,
    ILogger<LatencyOutbox> log) : IClientOutbox
{
    private readonly ConcurrentDictionary<string, Lane> lanes = new();

    public Task Send(string connectionId, Func<IGameClient, Task> send) => Enqueue(connectionId, () => send(clientOf(connectionId)));

    public Task SendToGroup(string group, Func<IGameClient, Task> send) => Enqueue($"group:{group}", () => send(groupOf(group)));

    private Task Enqueue(string key, Func<Task> send)
    {
        var lane = lanes.GetOrAdd(key, _ => new Lane());
        lock (lane)
        {
            var due = clock.GetUtcNow() + latency.NextDelay();
            if (due < lane.Due) due = lane.Due;
            lane.Due = due;
            lane.Tail = lane.Tail.ContinueWith(_ => SendAt(due, send), TaskScheduler.Default).Unwrap();
        }
        return Task.CompletedTask;
    }

    private async Task SendAt(DateTimeOffset due, Func<Task> send)
    {
        var wait = due - clock.GetUtcNow();
        if (wait > TimeSpan.Zero) await Task.Delay(wait, clock);
        try
        {
            await send();
        }
        catch (Exception e)
        {
            log.LogWarning(e, "A delayed send failed");
        }
    }

    /// <summary>One connection's (or group's) queue: the last message's send and its due time.</summary>
    private sealed class Lane
    {
        public Task Tail { get; set; } = Task.CompletedTask;

        public DateTimeOffset Due { get; set; } = DateTimeOffset.MinValue;
    }
}
