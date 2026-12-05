using System.Text.Json;
using System.Threading.Channels;
using Microsoft.AspNetCore.SignalR.Client;
using WarriorsAndCavalry.Contracts.Lobby;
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

    private readonly Channel<IReadOnlyList<LobbySummary>> lists = Channel.CreateUnbounded<IReadOnlyList<LobbySummary>>();
    private readonly Channel<LobbyView> lobbyUpdates = Channel.CreateUnbounded<LobbyView>();
    private readonly Channel<LobbyClosedNotice> lobbyCloses = Channel.CreateUnbounded<LobbyClosedNotice>();
    private readonly Channel<MatchStart> starts = Channel.CreateUnbounded<MatchStart>();
    private readonly Channel<Turn> turns = Channel.CreateUnbounded<Turn>();
    private readonly Channel<DesyncNotice> desyncs = Channel.CreateUnbounded<DesyncNotice>();
    private readonly Channel<PlayerLeftNotice> lefts = Channel.CreateUnbounded<PlayerLeftNotice>();
    private readonly Channel<MatchAbortedNotice> aborts = Channel.CreateUnbounded<MatchAbortedNotice>();

    private TestPlayer(HubConnection connection)
    {
        Connection = connection;
        connection.On<IReadOnlyList<LobbySummary>>("LobbiesChanged", lobbies => lists.Writer.TryWrite(lobbies));
        connection.On<LobbyView>("LobbyUpdated", lobby => lobbyUpdates.Writer.TryWrite(lobby));
        connection.On<LobbyClosedNotice>("LobbyClosed", notice => lobbyCloses.Writer.TryWrite(notice));
        connection.On<MatchStart>("MatchStarting", start => starts.Writer.TryWrite(start));
        connection.On<Turn>("TurnClosed", turn => turns.Writer.TryWrite(turn));
        connection.On<DesyncNotice>("Desynced", notice => desyncs.Writer.TryWrite(notice));
        connection.On<PlayerLeftNotice>("PlayerLeft", notice => lefts.Writer.TryWrite(notice));
        connection.On<MatchAbortedNotice>("MatchAborted", notice => aborts.Writer.TryWrite(notice));
    }

    public HubConnection Connection { get; }

    public Guid MatchId { get; private set; }

    /// <summary>Connects to <paramref name="factory"/>'s hub and says Hello as <paramref name="name"/> running <paramref name="build"/>.</summary>
    public static async Task<TestPlayer> Connect(ServerFactory factory, string name, string build = "dev")
    {
        var player = new TestPlayer(factory.CreateHubConnection());
        await player.Connection.StartAsync(TestContext.Current.CancellationToken);
        await player.Connection.InvokeAsync<HelloResult>("Hello", new ClientHello(ProtocolVersion.Current, build, name), TestContext.Current.CancellationToken);
        return player;
    }

    public Task<IReadOnlyList<LobbySummary>> NextList() => Next(lists);

    public Task<LobbyView> NextLobbyUpdate() => Next(lobbyUpdates);

    public Task<LobbyClosedNotice> NextLobbyClosed() => Next(lobbyCloses);

    public Task<IReadOnlyList<LobbySummary>> ListLobbies() =>
        Connection.InvokeAsync<IReadOnlyList<LobbySummary>>("ListLobbies", TestContext.Current.CancellationToken);

    public Task<LobbyView> CreateLobby(string name = "", uint seed = 4711) =>
        Connection.InvokeAsync<LobbyView>("CreateLobby", new CreateLobbyRequest(name, seed), TestContext.Current.CancellationToken);

    public Task<LobbyView> JoinLobby(Guid lobbyId) =>
        Connection.InvokeAsync<LobbyView>("JoinLobby", new JoinLobbyRequest(lobbyId), TestContext.Current.CancellationToken);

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
