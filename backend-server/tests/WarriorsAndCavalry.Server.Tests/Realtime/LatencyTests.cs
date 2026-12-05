using System.Diagnostics;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using WarriorsAndCavalry.Contracts.Realtime;
using WarriorsAndCavalry.Server.Realtime;

namespace WarriorsAndCavalry.Server.Tests.Realtime;

public sealed class LatencyTests(PostgresContainer postgres)
{
    private static SimulatedLatency Fixed(params int[] delays)
    {
        var queue = new Queue<int>(delays);
        return new SimulatedLatency(true, () => queue.Count > 0 ? queue.Dequeue() : 0);
    }

    [Fact]
    public async Task DelaysEachMessageBySetting()
    {
        var sent = new TaskCompletionSource<long>();
        var watch = Stopwatch.StartNew();
        var outbox = new LatencyOutbox(_ => null!, _ => null!, Fixed(80), TimeProvider.System, NullLogger<LatencyOutbox>.Instance);

        await outbox.Send("c1", _ => { sent.SetResult(watch.ElapsedMilliseconds); return Task.CompletedTask; });

        Assert.InRange(await sent.Task, 75, 5000);
    }

    [Fact]
    public async Task JitterNeverReorders()
    {
        var order = new List<int>();
        var done = new TaskCompletionSource();
        var outbox = new LatencyOutbox(_ => null!, _ => null!, Fixed(60, 0), TimeProvider.System, NullLogger<LatencyOutbox>.Instance);

        await outbox.Send("c1", _ => { lock (order) order.Add(1); return Task.CompletedTask; });
        await outbox.Send("c1", _ => { lock (order) order.Add(2); done.SetResult(); return Task.CompletedTask; });
        await done.Task;

        Assert.Equal([1, 2], order);
    }

    [Fact]
    public void IgnoredOutsideDevelopment()
    {
        var options = Options.Create(new SimulatedLatencyOptions { Milliseconds = 80 });

        Assert.False(SimulatedLatency.From(options, new Environment(Environments.Production), NullLogger.Instance).Active);
        Assert.True(SimulatedLatency.From(options, new Environment(Environments.Development), NullLogger.Instance).Active);
        Assert.False(SimulatedLatency.From(Options.Create(new SimulatedLatencyOptions()), new Environment(Environments.Development), NullLogger.Instance).Active);
    }

    [Fact]
    public async Task PingRoundTrip_IncludesBothDelays()
    {
        var cancel = TestContext.Current.CancellationToken;
        await using var factory = new ServerFactory(postgres.ConnectionString, settings: new Dictionary<string, string>
        {
            ["Realtime:SimulatedLatency:Milliseconds"] = "40",
        });
        await using var connection = factory.CreateHubConnection();
        await connection.StartAsync(cancel);
        await connection.InvokeAsync<PongResponse>("Ping", new PingRequest("warm"), cancel);

        var watch = Stopwatch.StartNew();
        await connection.InvokeAsync<PongResponse>("Ping", new PingRequest("x"), cancel);

        Assert.InRange(watch.ElapsedMilliseconds, 75, 5000);
    }

    private sealed class Environment(string name) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = name;
        public string ApplicationName { get; set; } = "test";
        public string ContentRootPath { get; set; } = "";
        public Microsoft.Extensions.FileProviders.IFileProvider ContentRootFileProvider { get; set; } = null!;
    }
}
