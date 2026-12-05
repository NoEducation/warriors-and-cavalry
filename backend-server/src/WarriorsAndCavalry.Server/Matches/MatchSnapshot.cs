namespace WarriorsAndCavalry.Server.Matches;

/// <summary>A running match as the development endpoint <c>GET /dev/matches</c> shows it.</summary>
/// <param name="MatchId">The match.</param>
/// <param name="Seed">Its map seed.</param>
/// <param name="Phase">Where it is in its life.</param>
/// <param name="Players">Its players' names, by slot.</param>
/// <param name="NextTurn">The number of the next turn to close.</param>
/// <param name="PendingCommands">Commands waiting for that turn.</param>
/// <param name="LastComparedTick">The last tick whose checksums every player reported; -1 before the first.</param>
public sealed record MatchSnapshot(
    Guid MatchId,
    uint Seed,
    string Phase,
    IReadOnlyList<string> Players,
    int NextTurn,
    int PendingCommands,
    int LastComparedTick);
