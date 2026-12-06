namespace WarriorsAndCavalry.Shared.Cqrs;

/// <summary>
/// A request that changes stored data and gives back a <typeparamref name="TResult"/> (such as a new id), sent through
/// <see cref="IDispatcher.Send{TResult}(ICommand{TResult}, CancellationToken)"/> to its one
/// <see cref="ICommandHandler{TCommand, TResult}"/>.
/// </summary>
/// <typeparam name="TResult">The value a successful command gives back.</typeparam>
public interface ICommand<TResult>
    where TResult : notnull;
