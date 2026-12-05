using System.Text.Json;
using WarriorsAndCavalry.Contracts.Matches;

namespace WarriorsAndCavalry.Contracts.Tests.Matches;

/// <summary>
/// One sample of every server → client match message, and the fixture files under
/// <c>docs/multiplayer-protocol/fixtures/</c> they are written to. The game's protocol tests decode the same files.
/// </summary>
public static class ProtocolFixtures
{
    public static readonly Guid MatchId = Guid.Parse("6f1c2a52-8a43-4c2e-9d0e-3b5f1e7a9c01");

    public static JsonElement Command(string json) => JsonDocument.Parse(json).RootElement.Clone();

    /// <summary>Fixture file name → the record written to it.</summary>
    public static readonly IReadOnlyDictionary<string, object> Samples = new Dictionary<string, object>
    {
        ["match-starting.json"] = new MatchStart(
            MatchId, 4011723452u, [new MatchPlayer(0, "Tab A"), new MatchPlayer(1, "Tab B")], 1, 2, 2, 10),
        ["turn-closed.json"] = new Turn(MatchId, 7,
        [
            new TurnCommand(0, Command("""{"type":"placeBuilding","kind":3,"tx":10,"ty":12}""")),
            new TurnCommand(1, Command("""{"type":"orderMove","unitIds":[4,5],"tx":20,"ty":21}""")),
        ]),
        ["turn-closed-empty.json"] = new Turn(MatchId, 8, []),
        ["desynced.json"] = new DesyncNotice(MatchId, 40, [new SlotChecksum(0, 3000000000u), new SlotChecksum(1, 17u)]),
        ["player-left.json"] = new PlayerLeftNotice(MatchId, 1, PlayerLeftReason.Disconnected),
        ["match-aborted.json"] = new MatchAbortedNotice(MatchId, "ReadyTimeout"),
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
