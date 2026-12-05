using Microsoft.AspNetCore.SignalR;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>
/// Delays every hub call by the simulated latency before it runs and again before its reply leaves, so a ping's round
/// trip shows both ways. SignalR runs one call per connection at a time, so calls keep their order. Does nothing when
/// the latency is off.
/// </summary>
/// <param name="latency">The delays.</param>
/// <param name="clock">The clock the delays run on.</param>
internal sealed class LatencyHubFilter(SimulatedLatency latency, TimeProvider clock) : IHubFilter
{
    public async ValueTask<object?> InvokeMethodAsync(
        HubInvocationContext invocationContext, Func<HubInvocationContext, ValueTask<object?>> next)
    {
        if (!latency.Active) return await next(invocationContext);
        await Task.Delay(latency.NextDelay(), clock);
        var result = await next(invocationContext);
        await Task.Delay(latency.NextDelay(), clock);
        return result;
    }
}
