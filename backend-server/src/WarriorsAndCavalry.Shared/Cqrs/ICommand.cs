namespace WarriorsAndCavalry.Shared.Cqrs;

/// <summary>
/// A request that changes stored data and gives back no value, sent through <see cref="IDispatcher.Send(ICommand, CancellationToken)"/>
/// to its one <see cref="ICommandHandler{TCommand}"/>. Not for live match state: that stays direct service calls.
/// </summary>
public interface ICommand;
