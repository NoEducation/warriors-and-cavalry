using System.Collections.Concurrent;
using System.Reflection;
using Microsoft.Extensions.DependencyInjection;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Shared.Cqrs;

/// <summary>
/// Opens a scope per call and runs the handler for the request's runtime type. The typed call for each request type is
/// built once by reflection and cached, so a call does no reflection.
/// </summary>
internal sealed class Dispatcher(IServiceScopeFactory scopes) : IDispatcher
{
    private delegate Task<TOut> Invoker<TOut>(IServiceProvider services, object request, CancellationToken ct);

    private static readonly ConcurrentDictionary<Type, Invoker<OperationResult>> Commands = new();

    public Task<OperationResult> Send(ICommand command, CancellationToken ct = default) =>
        Run(Commands.GetOrAdd(command.GetType(), type => Build<OperationResult>(nameof(CommandInvoker), type)), command, ct);

    public Task<OperationResult<TResult>> Send<TResult>(ICommand<TResult> command, CancellationToken ct = default)
        where TResult : notnull =>
        Run(Cache<TResult>.Commands.GetOrAdd(command.GetType(),
            type => Build<OperationResult<TResult>>(nameof(CommandInvoker), type, typeof(TResult))), command, ct);

    public Task<OperationResult<TResult>> Query<TResult>(IQuery<TResult> query, CancellationToken ct = default)
        where TResult : notnull =>
        Run(Cache<TResult>.Queries.GetOrAdd(query.GetType(),
            type => Build<OperationResult<TResult>>(nameof(QueryInvoker), type, typeof(TResult))), query, ct);

    private async Task<TOut> Run<TOut>(Invoker<TOut> invoker, object request, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        return await invoker(scope.ServiceProvider, request, ct);
    }

    /// <summary>Makes the typed invoker for <paramref name="requestType"/> from one of the generic methods below.</summary>
    private static Invoker<TOut> Build<TOut>(string method, Type requestType, params Type[] results)
    {
        var generic = typeof(Dispatcher).GetMethods(BindingFlags.NonPublic | BindingFlags.Static)
            .Single(each => each.Name == method && each.GetGenericArguments().Length == 1 + results.Length);
        return (Invoker<TOut>)generic.MakeGenericMethod([requestType, .. results]).Invoke(null, null)!;
    }

    private static Invoker<OperationResult> CommandInvoker<TCommand>()
        where TCommand : ICommand =>
        (services, request, ct) => Handler<ICommandHandler<TCommand>>(services, typeof(TCommand)).Handle((TCommand)request, ct);

    private static Invoker<OperationResult<TResult>> CommandInvoker<TCommand, TResult>()
        where TCommand : ICommand<TResult>
        where TResult : notnull =>
        (services, request, ct) =>
            Handler<ICommandHandler<TCommand, TResult>>(services, typeof(TCommand)).Handle((TCommand)request, ct);

    private static Invoker<OperationResult<TResult>> QueryInvoker<TQuery, TResult>()
        where TQuery : IQuery<TResult>
        where TResult : notnull =>
        (services, request, ct) =>
            Handler<IQueryHandler<TQuery, TResult>>(services, typeof(TQuery)).Handle((TQuery)request, ct);

    private static THandler Handler<THandler>(IServiceProvider services, Type requestType)
        where THandler : notnull =>
        services.GetService<THandler>()
        ?? throw new InvalidOperationException(
            $"No handler is registered for {requestType.Name}; call AddCqrs with the assembly that holds it.");

    /// <summary>The cached invokers for requests giving back a <typeparamref name="TResult"/>.</summary>
    private static class Cache<TResult>
        where TResult : notnull
    {
        public static readonly ConcurrentDictionary<Type, Invoker<OperationResult<TResult>>> Commands = new();

        public static readonly ConcurrentDictionary<Type, Invoker<OperationResult<TResult>>> Queries = new();
    }
}
