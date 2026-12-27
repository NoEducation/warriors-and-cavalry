using System.Text.Json;
using WarriorsAndCavalry.Contracts.Lobby;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Contracts.Realtime;

namespace WarriorsAndCavalry.Contracts.Tests.Matches;

/// <summary>
/// One sample of every server → client message and hub reply, and the fixture files under
/// <c>docs/multiplayer-protocol/fixtures/</c> they are written to. The game's protocol tests decode the same files.
/// </summary>
public static class ProtocolFixtures
{
    public static readonly Guid MatchId = Guid.Parse("6f1c2a52-8a43-4c2e-9d0e-3b5f1e7a9c01");

    public static readonly Guid LobbyId = Guid.Parse("0b7d4c1e-2f3a-4e5b-8c6d-7e8f9a0b1c2d");
    public static readonly Guid HostId = Guid.Parse("a1b2c3d4-e5f6-4a1b-8c2d-3e4f5a6b7c8d");
    public static readonly Guid GuestId = Guid.Parse("d4c3b2a1-6f5e-4b1a-9d2c-8c7b6a5f4e3d");

    public static JsonElement Command(string json) => JsonDocument.Parse(json).RootElement.Clone();

    /// <summary>Fixture file name → the record written to it.</summary>
    public static readonly IReadOnlyDictionary<string, object> Samples = new Dictionary<string, object>
    {
        ["match-starting.json"] = new MatchStart(
            MatchId, 4011723452u, [new MatchPlayer(0, "Tab A", 1), new MatchPlayer(3, "Tab B", 2)],
            [new MatchComputer(1, ComputerLevel.Hard, 2)], 3, 2, 2, 10),
        ["turn-closed.json"] = new Turn(MatchId, 7,
        [
            new TurnCommand(0, Command("""{"type":"placeBuilding","kind":3,"tx":10,"ty":12}""")),
            new TurnCommand(1, Command("""{"type":"orderMove","unitIds":[4,5],"tx":20,"ty":21}""")),
        ]),
        ["turn-closed-empty.json"] = new Turn(MatchId, 8, []),
        ["desynced.json"] = new DesyncNotice(MatchId, 40, [new SlotChecksum(0, 3000000000u), new SlotChecksum(1, 17u)]),
        ["player-left.json"] = new PlayerLeftNotice(MatchId, 1, PlayerLeftReason.Disconnected, false),
        ["match-aborted.json"] = new MatchAbortedNotice(MatchId, "ReadyTimeout"),
        ["lobbies-changed.json"] = new List<LobbySummary>
        {
            new(LobbyId, "Tab A's game", "Tab A", "3f2a9c1", 1, 4),
            new(Guid.Parse("5e6f7a8b-9c0d-4e1f-a2b3-c4d5e6f7a8b9"), "Evening match", "Ann", "dev", 2, 2),
        },
        ["lobby-updated.json"] = new LobbyView(LobbyId, 6, "Tab A's game", 4011723452u, HostId, "3f2a9c1", 4,
            [new LobbyMember(HostId, "Tab A", 0, 0, 1), new LobbyMember(GuestId, "Tab B", 1, 3, 2)],
            [new LobbyComputer(2, 1, 2, ComputerLevel.Hard)]),
        ["lobby-closed.json"] = new LobbyClosedNotice(LobbyId, LobbyClosedReason.HostLeft),
        ["hub-result-value.json"] = HubResult.Success(new HelloResult(HostId)),
        ["hub-result-empty.json"] = HubResult.Success(null),
        ["hub-result-refused.json"] = HubResult.Refused("LobbyFull"),
    };

    /// <summary>The fixture folder, found by walking up from the test binaries to the repository root.</summary>
    public static string Folder()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            if (File.Exists(Path.Combine(dir.FullName, "docs", "multiplayer-protocol.md")))
                return Path.Combine(dir.FullName, "docs", "multiplayer-protocol", "fixtures");
        }
        throw new DirectoryNotFoundException("docs/multiplayer-protocol.md not found above the test binaries");
    }
}
