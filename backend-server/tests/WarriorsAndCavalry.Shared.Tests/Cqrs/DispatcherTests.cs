using Microsoft.Extensions.DependencyInjection;
using WarriorsAndCavalry.Shared.Cqrs;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Shared.Tests.Cqrs;

/// <summary>The dispatcher, on a real service provider with the handlers below registered by <c>AddCqrs</c>.</summary>
public sealed class DispatcherTests
{
    private static ServiceProvider Provider(Ran? ran = null)
    {
        var services = new ServiceCollection();
        services.AddSingleton(ran ?? new Ran());
        services.AddScoped<ScopeMarker>();
        services.AddCqrs(typeof(DispatcherTests).Assembly);
        return services.BuildServiceProvider(new ServiceProviderOptions { ValidateScopes = true, ValidateOnBuild = true });
    }

    [Fact]
    public async Task Send_RunsTheCommandHandler()
    {
        var ran = new Ran();
        await using var provider = Provider(ran);

        var result = await provider.GetRequiredService<IDispatcher>().Send(new Ping(), TestContext.Current.CancellationToken);

        Assert.True(result.Success);
        Assert.Equal(1, ran.Count);
    }

    [Fact]
    public async Task Send_ReturnsTheHandlersValue()
    {
        await using var provider = Provider();

        var result = await provider.GetRequiredService<IDispatcher>().Send(new Make(), TestContext.Current.CancellationToken);

        Assert.Equal(42, result.Value);
    }

    [Fact]
    public async Task Query_ReturnsTheHandlersFailure()
    {
        await using var provider = Provider();

        var result = await provider.GetRequiredService<IDispatcher>().Query(new Find(), TestContext.Current.CancellationToken);

        Assert.False(result.Success);
        Assert.Equal(OperationErrors.LobbyGone, result.Error);
    }

    [Fact]
    public async Task MissingHandler_Throws()
    {
        await using var provider = Provider();

        var thrown = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            provider.GetRequiredService<IDispatcher>().Send(new Orphan(), TestContext.Current.CancellationToken));

        Assert.Contains(nameof(Orphan), thrown.Message);
    }

    [Fact]
    public async Task EachCall_GetsItsOwnScope()
    {
        await using var provider = Provider();
        var dispatcher = provider.GetRequiredService<IDispatcher>();

        var calls = await Task.WhenAll(
            dispatcher.Query(new WhichScope(), TestContext.Current.CancellationToken),
            dispatcher.Query(new WhichScope(), TestContext.Current.CancellationToken));

        Assert.NotEqual(calls[0].Value, calls[1].Value);
    }

    [Fact]
    public void AddCqrsTwice_RegistersEachHandlerOnce()
    {
        var services = new ServiceCollection();
        var assembly = typeof(DispatcherTests).Assembly;

        services.AddCqrs(assembly).AddCqrs(assembly);

        Assert.Single(services, each => each.ServiceType == typeof(ICommandHandler<Ping>));
        Assert.Single(services, each => each.ServiceType == typeof(IDispatcher));
    }

    private sealed class Ran
    {
        public int Count;
    }

    private sealed class ScopeMarker
    {
        public Guid Id { get; } = Guid.NewGuid();
    }

    private sealed record Ping : ICommand;

    private sealed record Make : ICommand<int>;

    private sealed record Find : IQuery<string>;

    private sealed record WhichScope : IQuery<Guid>;

    private sealed record Orphan : ICommand;

    private sealed class PingHandler(Ran ran) : ICommandHandler<Ping>
    {
        public Task<OperationResult> Handle(Ping command, CancellationToken ct)
        {
            Interlocked.Increment(ref ran.Count);
            return Task.FromResult(OperationResult.Ok());
        }
    }

    private sealed class MakeHandler : ICommandHandler<Make, int>
    {
        public Task<OperationResult<int>> Handle(Make command, CancellationToken ct) => Task.FromResult<OperationResult<int>>(42);
    }

    private sealed class FindHandler : IQueryHandler<Find, string>
    {
        public Task<OperationResult<string>> Handle(Find query, CancellationToken ct) =>
            Task.FromResult<OperationResult<string>>(OperationErrors.LobbyGone);
    }

    private sealed class WhichScopeHandler(ScopeMarker marker) : IQueryHandler<WhichScope, Guid>
    {
        public async Task<OperationResult<Guid>> Handle(WhichScope query, CancellationToken ct)
        {
            await Task.Yield();
            return marker.Id;
        }
    }
}
