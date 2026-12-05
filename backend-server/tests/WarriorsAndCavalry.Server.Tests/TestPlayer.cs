using System.Text.Json;
using System.Threading.Channels;
using Microsoft.AspNetCore.SignalR.Client;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Contracts.Realtime;

namespace WarriorsAndCavalry.Server.Tests;

/// <summary>
/// A player for hub tests: a real hub connection that said Hello, and a queue of every server message it received,
/// awaited with a timeout.
/// </summary>
public sealed class TestPlayer : IAsyncDisposable
{
    private static readonly TimeSpan Wait = TimeSpan.FromSeconds(10);

    private readonly Channel<MatchStart> starts = Channel.CreateUnbounded<MatchStart>();
    private readonly Channel<Turn> turns = Channel.CreateUnbounded<Turn>();
    private readonly Channel<DesyncNotice> desyncs = Channel.CreateUnbounded<DesyncNotice>();
    private readonly Channel<PlayerLeftNotice> lefts = Channel.CreateUnbounded<PlayerLeftNotice>();
    private readonly Channel<MatchAbortedNotice> aborts = Channel.CreateUnbounded<MatchAbortedNotice>();

    private TestPlayer(HubConnection connection)
    {
        Connection = connection;
        connection.On<MatchStart>("MatchStarting", start => starts.Writer.TryWrite(start));
        connection.On<Turn>("TurnClosed", turn => turns.Writer.TryWrite(turn));
        connection.On<DesyncNotice>("Desynced", notice => desyncs.Writer.TryWrite(notice));
        connection.On<PlayerLeftNotice>("PlayerLeft", notice => lefts.Writer.TryWrite(notice));
        connection.On<MatchAbortedNotice>("MatchAborted", notice => aborts.Writer.TryWrite(notice));
    }

    public HubConnection Connection { get; }

    public Guid MatchId { get; private set; }

    /// <summary>Connects to <paramref name="factory"/>'s hub and says Hello as <paramref name="name"/>.</summary>
    public static async Task<TestPlayer> Connect(ServerFactory factory, string name)
    {
        var player = new TestPlayer(factory.CreateHubConnection());
        await player.Connection.StartAsync(TestContext.Current.CancellationToken);
        await player.Connection.InvokeAsync<HelloResult>("Hello", new ClientHello(ProtocolVersion.Current, name), TestContext.Current.CancellationToken);
        return player;
    }

    public async Task<MatchStart> NextStart()
    {
        var start = await Next(starts);
        MatchId = start.MatchId;
        return start;
    }

    public Task<Turn> NextTurn() => Next(turns);

    public Task<DesyncNotice> NextDesync() => Next(desyncs);

    public Task<PlayerLeftNotice> NextLeft() => Next(lefts);

    public Task<MatchAbortedNotice> NextAbort() => Next(aborts);

    /// <summary>True when a desync notice is waiting.</summary>
    public bool HasDesync => desyncs.Reader.TryPeek(out _);

    public Task Invoke(string method, params object[] args) =>
        Connection.InvokeCoreAsync(method, args, TestContext.Current.CancellationToken);

    public Task Ready() => Invoke("MatchReady", new MatchReadyRequest(MatchId));

    public Task Submit(string commandJson) =>
        Invoke("SubmitCommand", new SubmitCommandRequest(MatchId, JsonDocument.Parse(commandJson).RootElement.Clone()));

    public Task ReportChecksum(int tick, uint checksum) => Invoke("ReportChecksum", new ChecksumReport(MatchId, tick, checksum));

    public async ValueTask DisposeAsync() => await Connection.DisposeAsync();

    private static async Task<T> Next<T>(Channel<T> channel)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(TestContext.Current.CancellationToken);
        timeout.CancelAfter(Wait);
        return await channel.Reader.ReadAsync(timeout.Token);
    }
}
