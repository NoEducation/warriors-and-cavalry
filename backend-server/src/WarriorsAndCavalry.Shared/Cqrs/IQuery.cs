namespace WarriorsAndCavalry.Shared.Cqrs;

/// <summary>
/// A request that reads stored data and changes nothing, sent through
/// <see cref="IDispatcher.Query{TResult}(IQuery{TResult}, CancellationToken)"/> to its one
/// <see cref="IQueryHandler{TQuery, TResult}"/>.
/// </summary>
/// <typeparam name="TResult">What the query reads.</typeparam>
public interface IQuery<TResult>
    where TResult : notnull;
