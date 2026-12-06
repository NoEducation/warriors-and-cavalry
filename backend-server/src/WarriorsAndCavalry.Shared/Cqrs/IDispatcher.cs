using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Shared.Cqrs;

/// <summary>
/// Sends a command or query to its one handler, in a DI scope of its own. Use it for work on stored data; live match
/// and lobby state stays direct service calls. Registered by <c>AddCqrs</c>.
/// </summary>
public interface IDispatcher
{
    /// <summary>Runs <paramref name="command"/>'s handler.</summary>
    /// <param name="command">The command.</param>
    /// <param name="ct">Cancels the work.</param>
    /// <returns>Success, or why not.</returns>
    /// <exception cref="InvalidOperationException">No handler is registered for the command's type.</exception>
    Task<OperationResult> Send(ICommand command, CancellationToken ct = default);

    /// <summary>Runs <paramref name="command"/>'s handler.</summary>
    /// <typeparam name="TResult">The value a successful command gives back.</typeparam>
    /// <param name="command">The command.</param>
    /// <param name="ct">Cancels the work.</param>
    /// <returns>The value, or why not.</returns>
    /// <exception cref="InvalidOperationException">No handler is registered for the command's type.</exception>
    Task<OperationResult<TResult>> Send<TResult>(ICommand<TResult> command, CancellationToken ct = default)
        where TResult : notnull;

    /// <summary>Runs <paramref name="query"/>'s handler.</summary>
    /// <typeparam name="TResult">What the query reads.</typeparam>
    /// <param name="query">The query.</param>
    /// <param name="ct">Cancels the work.</param>
    /// <returns>The answer, or why not.</returns>
    /// <exception cref="InvalidOperationException">No handler is registered for the query's type.</exception>
    Task<OperationResult<TResult>> Query<TResult>(IQuery<TResult> query, CancellationToken ct = default)
        where TResult : notnull;
}
