using WarriorsAndCavalry.Contracts.Matches;

namespace WarriorsAndCavalry.Matches.Domain;

/// <summary>
/// Compares the checksums the players of one match report for each checksum tick. Not thread-safe: its match's lock
/// guards it.
/// </summary>
/// <param name="players">How many slots report.</param>
/// <param name="windowTicks">Ticks a checksum tick waits for every report; one still incomplete after that is a stall.</param>
internal sealed class ChecksumJudge(int players, int windowTicks)
{
    private readonly SortedDictionary<int, uint?[]> waiting = [];

    /// <summary>The last tick every player reported, compared equal or not; -1 before the first.</summary>
    public int LastComparedTick { get; private set; } = -1;

    /// <summary>
    /// Takes <paramref name="slot"/>'s <paramref name="checksum"/> for <paramref name="tick"/>. Returns null while other
    /// reports are missing or when every report agrees. Returns a desync when the reports for the tick differ, and a
    /// stall when an older tick still missing reports falls out of the window (a player stopped reporting).
    /// </summary>
    public ChecksumVerdict? Report(int slot, int tick, uint checksum)
    {
        if (!waiting.TryGetValue(tick, out var bySlot))
        {
            bySlot = new uint?[players];
            waiting[tick] = bySlot;
        }
        bySlot[slot] = checksum;
        if (DropBefore(tick - windowTicks) is { } stall) return stall;
        if (bySlot.Any(reported => reported is null)) return null;

        waiting.Remove(tick);
        LastComparedTick = Math.Max(LastComparedTick, tick);
        if (bySlot.Distinct().Count() == 1) return null;
        return ChecksumVerdict.Desync([.. bySlot.Select((reported, i) => new SlotChecksum(i, reported!.Value))]);
    }

    /// <summary>Forgets every tick before <paramref name="tick"/>; the earliest of them still missing reports, as a stall.</summary>
    private ChecksumVerdict? DropBefore(int tick)
    {
        ChecksumVerdict? stall = null;
        foreach (var old in waiting.Keys.TakeWhile(key => key < tick).ToList())
        {
            var missing = waiting[old].Select((reported, i) => (reported, i)).Where(each => each.reported is null).Select(each => each.i).ToList();
            stall ??= ChecksumVerdict.Stall(old, missing);
            waiting.Remove(old);
        }
        return stall;
    }
}
