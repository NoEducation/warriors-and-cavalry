using System.Collections.Concurrent;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using WarriorsAndCavalry.Contracts.Lobby;
using WarriorsAndCavalry.Lobby.Application;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Server.Tests.Realtime;

/// <summary>Every hub call answers a result; a call that fails unexpectedly answers ServerError and closes the connection.</summary>
public sealed class HubResultFilterTests(PostgresContainer postgres)
{
    private static readonly TimeSpan Wait = TimeSpan.FromSeconds(10);

    [Fact]
    public async Task Refusal_LeavesTheConnectionOpen()
    {
        await using var factory = new ServerFactory(postgres.ConnectionString);
        await using var host = await TestPlayer.Connect(factory, "Ann");
        await using var guest = await TestPlayer.Connect(factory, "Bob");
        await using var late = await TestPlayer.Connect(factory, "Cid");
        var lobby = await host.CreateLobby();
        await guest.JoinLobby(lobby.LobbyId);
        await host.Invoke("SetLobbyMap", new SetLobbyMapRequest(4711, 2));

        var full = await Assert.ThrowsAsync<Refused>(() => late.JoinLobby(lobby.LobbyId));
        var lobbies = await late.ListLobbies();

        Assert.Equal("LobbyFull", full.Code);
        Assert.NotNull(lobbies);
        Assert.Equal(HubConnectionState.Connected, late.Connection.State);
    }

    [Fact]
    public async Task ThrowingService_AnswersServerErrorAndCloses() =>
        await AnswersServerErrorAndCloses(player => player.ListLobbies());

    [Fact]
    public async Task ThrowingService_InVoidMethod_AnswersServerErrorAndCloses() =>
        await AnswersServerErrorAndCloses(player => player.Invoke("LeaveLobby"));

    [Fact]
    public async Task ThrowingService_WithLatency_AnswersServerErrorAndCloses() =>
        await AnswersServerErrorAndCloses(player => player.ListLobbies(), new Dictionary<string, string>
        {
            ["Realtime:SimulatedLatency:Milliseconds"] = "20",
        });

    [Fact]
    public async Task ServerError_IsLogged()
    {
        var logs = new CapturingLogs();
        await using var factory = Throwing(services: services => services.AddSingleton<ILoggerProvider>(logs));
        await using var player = await TestPlayer.Connect(factory, "Ann");

        await Assert.ThrowsAsync<Refused>(() => player.ListLobbies());

        var errors = logs.Entries.Where(each => each.Level == LogLevel.Error && each.Message.Contains("ListLobbies")).ToList();
        Assert.Single(errors);
        Assert.IsType<InvalidOperationException>(errors[0].Exception);
    }

    private async Task AnswersServerErrorAndCloses(Func<TestPlayer, Task> call, IReadOnlyDictionary<string, string>? settings = null)
    {
        await using var factory = Throwing(settings);
        await using var player = await TestPlayer.Connect(factory, "Ann");
        var closed = new TaskCompletionSource();
        player.Connection.Closed += _ =>
        {
            closed.TrySetResult();
            return Task.CompletedTask;
        };

        var error = await Assert.ThrowsAsync<Refused>(() => call(player));
        await closed.Task.WaitAsync(Wait, TestContext.Current.CancellationToken);

        Assert.Equal("ServerError", error.Code);
        Assert.DoesNotContain(ThrowingLobbies.Secret, error.Message);
        Assert.Equal(HubConnectionState.Disconnected, player.Connection.State);
    }

    private ServerFactory Throwing(IReadOnlyDictionary<string, string>? settings = null, Action<IServiceCollection>? services = null) =>
        new(postgres.ConnectionString, settings: settings, services: collection =>
        {
            collection.RemoveAll<ILobbyService>();
            collection.AddSingleton<ILobbyService, ThrowingLobbies>();
            services?.Invoke(collection);
        });

    /// <summary>A lobby service that fails: listing always, leaving the first time (later leaves come from the disconnect).</summary>
    private sealed class ThrowingLobbies : ILobbyService
    {
        public const string Secret = "secret detail";

        private int leaves;

        public IReadOnlyList<LobbySummary> List() => throw new InvalidOperationException(Secret);

        public Task Leave(PlayerId player) =>
            Interlocked.Increment(ref leaves) == 1 ? throw new InvalidOperationException(Secret) : Task.CompletedTask;

        public Task<OperationResult<LobbyView>> Create(Player host, string? name, uint seed) => throw new NotSupportedException();

        public Task<OperationResult<LobbyView>> Join(Player player, Guid lobbyId) => throw new NotSupportedException();

        public Task<OperationResult> Move(PlayerId player, MoveSeatRequest request) => throw new NotSupportedException();

        public Task<OperationResult> SetTeam(PlayerId player, SetTeamRequest request) => throw new NotSupportedException();

        public Task<OperationResult> SetComputer(PlayerId player, SetComputerRequest request) => throw new NotSupportedException();

        public Task<OperationResult> SetMap(PlayerId player, SetLobbyMapRequest request) => throw new NotSupportedException();

        public Task<OperationResult> Start(PlayerId host) => throw new NotSupportedException();

        public bool Draining => false;

        public void Drain() => throw new NotSupportedException();

        public void Resume() => throw new NotSupportedException();

        public IReadOnlyList<LobbyView> Describe() => [];
    }

    private sealed record LogEntry(LogLevel Level, string Message, Exception? Exception);

    /// <summary>Keeps every log entry the server writes.</summary>
    private sealed class CapturingLogs : ILoggerProvider, ILogger
    {
        public ConcurrentQueue<LogEntry> Entries { get; } = new();

        public ILogger CreateLogger(string categoryName) => this;

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
            Entries.Enqueue(new LogEntry(logLevel, formatter(state, exception), exception));

        public void Dispose()
        {
        }
    }
}
