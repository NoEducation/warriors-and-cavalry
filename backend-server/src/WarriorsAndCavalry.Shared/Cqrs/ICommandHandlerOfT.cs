using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Shared.Cqrs;

/// <summary>Carries out one kind of <see cref="ICommand{TResult}"/>. Registered as scoped by <c>AddCqrs</c>.</summary>
/// <typeparam name="TCommand">The command handled.</typeparam>
/// <typeparam name="TResult">The value a successful command gives back.</typeparam>
public interface ICommandHandler<in TCommand, TResult>
    where TCommand : ICommand<TResult>
    where TResult : notnull
{
    /// <summary>Carries out <paramref name="command"/>.</summary>
    /// <param name="command">The command.</param>
    /// <param name="ct">Cancels the work.</param>
    /// <returns>The value, or why not.</returns>
    Task<OperationResult<TResult>> Handle(TCommand command, CancellationToken ct);
}
