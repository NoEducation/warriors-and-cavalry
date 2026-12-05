using WarriorsAndCavalry.Contracts.Matches;

namespace WarriorsAndCavalry.Server.Matches;

/// <summary>
/// What <see cref="ChecksumJudge"/> found wrong: the players' checksums for one tick differ (<see cref="Differing"/>),
/// or a tick fell out of the window with reports still missing (<see cref="StalledTick"/>, <see cref="MissingSlots"/>).
/// </summary>
/// <param name="Differing">Every slot's checksum of a tick whose reports differ; null for a stall.</param>
/// <param name="StalledTick">The tick still missing reports when it left the window; null for a desync.</param>
/// <param name="MissingSlots">The slots that never reported <paramref name="StalledTick"/>; empty for a desync.</param>
internal sealed record ChecksumVerdict(IReadOnlyList<SlotChecksum>? Differing, int? StalledTick, IReadOnlyList<int> MissingSlots)
{
    /// <summary>The players' checksums for one tick differ.</summary>
    public static ChecksumVerdict Desync(IReadOnlyList<SlotChecksum> differing) => new(differing, null, []);

    /// <summary>Reports for <paramref name="tick"/> from <paramref name="missing"/> never came within the window.</summary>
    public static ChecksumVerdict Stall(int tick, IReadOnlyList<int> missing) => new(null, tick, missing);
}
