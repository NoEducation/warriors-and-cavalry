using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Shared.Cqrs;

/// <summary>Carries out one kind of <see cref="ICommand"/>. Registered as scoped by <c>AddCqrs</c>.</summary>
/// <typeparam name="TCommand">The command handled.</typeparam>
public interface ICommandHandler<in TCommand>
    where TCommand : ICommand
{
    /// <summary>Carries out <paramref name="command"/>.</summary>
    /// <param name="command">The command.</param>
    /// <param name="ct">Cancels the work.</param>
    /// <returns>Success, or why not.</returns>
    Task<OperationResult> Handle(TCommand command, CancellationToken ct);
}
