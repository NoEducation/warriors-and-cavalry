using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Shared.Tests.Results;

/// <summary>The codes are the protocol: the client maps each to a sentence, so none may change.</summary>
public sealed class OperationErrorsTests
{
    [Fact]
    public void Codes_MatchTheProtocol() =>
        Assert.Equal(
            ["HelloFirst", "NotInMatch", "MatchNotRunning", "CommandTooLarge", "TooManyCommands", "BadChecksumTick",
             "AlreadyInMatch", "AlreadyInLobby", "LobbyFull", "LobbyGone", "NotHost", "NotEnoughPlayers", "BuildMismatch",
             "ServerError"],
            new[]
            {
                OperationErrors.HelloFirst, OperationErrors.NotInMatch, OperationErrors.MatchNotRunning,
                OperationErrors.CommandTooLarge, OperationErrors.TooManyCommands, OperationErrors.BadChecksumTick,
                OperationErrors.AlreadyInMatch, OperationErrors.AlreadyInLobby, OperationErrors.LobbyFull,
                OperationErrors.LobbyGone, OperationErrors.NotHost, OperationErrors.NotEnoughPlayers,
                OperationErrors.BuildMismatch, OperationErrors.ServerError,
            }.Select(error => error.Code));
}
