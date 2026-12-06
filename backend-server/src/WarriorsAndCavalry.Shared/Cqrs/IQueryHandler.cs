using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Shared.Cqrs;

/// <summary>Answers one kind of <see cref="IQuery{TResult}"/>. Registered as scoped by <c>AddCqrs</c>.</summary>
/// <typeparam name="TQuery">The query answered.</typeparam>
/// <typeparam name="TResult">What the query reads.</typeparam>
public interface IQueryHandler<in TQuery, TResult>
    where TQuery : IQuery<TResult>
    where TResult : notnull
{
    /// <summary>Answers <paramref name="query"/>.</summary>
    /// <param name="query">The query.</param>
    /// <param name="ct">Cancels the work.</param>
    /// <returns>The answer, or why not.</returns>
    Task<OperationResult<TResult>> Handle(TQuery query, CancellationToken ct);
}
