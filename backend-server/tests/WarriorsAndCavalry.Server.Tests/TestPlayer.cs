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

    /// <summary>
    /// Connects to <paramref name="factory"/>'s hub and says Hello as <paramref name="name"/> running <paramref name="build"/>;
    /// <paramref name="headers"/> go on every request of the connection.
    /// </summary>
    public static async Task<TestPlayer> Connect(
        ServerFactory factory, string name, string build = "dev", IDictionary<string, string>? headers = null)
    {
        var player = new TestPlayer(factory.CreateHubConnection(headers));
        await player.Connection.StartAsync(TestContext.Current.CancellationToken);
        try
        {
            await player.Hello(name, build);
        }
        catch
        {
            await player.DisposeAsync();
            throw;
        }
        return player;
    }

    /// <summary>Says Hello (again) as <paramref name="name"/>; the player's id.</summary>
    public async Task<Guid> Hello(string name, string build = "dev") =>
        (await Connection.Call<HelloResult>("Hello", new ClientHello(ProtocolVersion.Current, build, name))).PlayerId;

    public Task<IReadOnlyList<LobbySummary>> NextList() => Next(lists);

    public Task<LobbyView> NextLobbyUpdate() => Next(lobbyUpdates);

    public Task<LobbyClosedNotice> NextLobbyClosed() => Next(lobbyCloses);

    public Task<IReadOnlyList<LobbySummary>> ListLobbies() =>
        Connection.Call<IReadOnlyList<LobbySummary>>("ListLobbies");

    public Task<LobbyView> CreateLobby(string name = "", uint seed = 4711) =>
        Connection.Call<LobbyView>("CreateLobby", new CreateLobbyRequest(name, seed));

    public Task<LobbyView> JoinLobby(Guid lobbyId) =>
        Connection.Call<LobbyView>("JoinLobby", new JoinLobbyRequest(lobbyId));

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
        Connection.Call(method, args);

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
