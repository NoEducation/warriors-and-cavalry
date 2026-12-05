using WarriorsAndCavalry.Contracts.Matches;

namespace WarriorsAndCavalry.Server.Matches;

/// <summary>
/// Compares the checksums the players of one match report for each checksum tick. Not thread-safe: its match's lock
/// guards it.
/// </summary>
/// <param name="players">How many slots report.</param>
/// <param name="windowTicks">Ticks a checksum tick waits for every report before it is dropped.</param>
internal sealed class ChecksumJudge(int players, int windowTicks)
{
    private readonly SortedDictionary<int, uint?[]> waiting = [];

    /// <summary>The last tick every player reported, compared equal or not; -1 before the first.</summary>
    public int LastComparedTick { get; private set; } = -1;

    /// <summary>
    /// Takes <paramref name="slot"/>'s <paramref name="checksum"/> for <paramref name="tick"/>. Returns null while other
    /// reports are missing or when every report agrees; when they differ, every slot's checksum.
    /// </summary>
    public IReadOnlyList<SlotChecksum>? Report(int slot, int tick, uint checksum)
    {
        if (!waiting.TryGetValue(tick, out var bySlot))
        {
            bySlot = new uint?[players];
            waiting[tick] = bySlot;
        }
        bySlot[slot] = checksum;
        DropBefore(tick - windowTicks);
        if (bySlot.Any(reported => reported is null)) return null;

        waiting.Remove(tick);
        LastComparedTick = Math.Max(LastComparedTick, tick);
        if (bySlot.Distinct().Count() == 1) return null;
        return [.. bySlot.Select((reported, i) => new SlotChecksum(i, reported!.Value))];
    }

    private void DropBefore(int tick)
    {
        foreach (var old in waiting.Keys.TakeWhile(key => key < tick).ToList()) waiting.Remove(old);
    }
}
