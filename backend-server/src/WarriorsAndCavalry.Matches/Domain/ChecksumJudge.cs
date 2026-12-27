using WarriorsAndCavalry.Contracts.Matches;

namespace WarriorsAndCavalry.Matches.Domain;

/// <summary>
/// Compares the checksums the people of one match report for each checksum tick. Not thread-safe: its match's lock
/// guards it.
/// </summary>
/// <param name="slots">The slots that report.</param>
/// <param name="windowTicks">Ticks a checksum tick waits for every report; one still incomplete after that is a stall.</param>
internal sealed class ChecksumJudge(IReadOnlyList<int> slots, int windowTicks)
{
    private readonly SortedSet<int> reporting = [.. slots];
    private readonly SortedDictionary<int, SortedDictionary<int, uint>> waiting = [];

    /// <summary>The last tick every player reported, compared equal or not; -1 before the first.</summary>
    public int LastComparedTick { get; private set; } = -1;

    /// <summary>
    /// Takes <paramref name="slot"/>'s <paramref name="checksum"/> for <paramref name="tick"/>. Returns null while other
    /// reports are missing or when every report agrees. Returns a desync when the reports for the tick differ, and a
    /// stall when an older tick still missing reports falls out of the window (a player stopped reporting).
    /// </summary>
    public ChecksumVerdict? Report(int slot, int tick, uint checksum)
    {
        if (!waiting.TryGetValue(tick, out var bySlot)) waiting[tick] = bySlot = [];
        bySlot[slot] = checksum;
        if (DropBefore(tick - windowTicks) is { } stall) return stall;
        if (MissingFrom(bySlot).Count > 0) return null;

        waiting.Remove(tick);
        LastComparedTick = Math.Max(LastComparedTick, tick);
        if (bySlot.Values.Distinct().Count() == 1) return null;
        return ChecksumVerdict.Desync([.. bySlot.Select(report => new SlotChecksum(report.Key, report.Value))]);
    }

    /// <summary>
    /// Waits no longer for <paramref name="slot"/>, who left. Ticks only they had not reported are dropped without a
    /// comparison; the next tick is compared among those still playing.
    /// </summary>
    public void Remove(int slot)
    {
        reporting.Remove(slot);
        foreach (var tick in waiting.Where(each => MissingFrom(each.Value).Count == 0).Select(each => each.Key).ToList()) waiting.Remove(tick);
    }

    private List<int> MissingFrom(SortedDictionary<int, uint> bySlot) => [.. reporting.Where(slot => !bySlot.ContainsKey(slot))];

    /// <summary>Forgets every tick before <paramref name="tick"/>; the earliest of them, which misses reports, as a stall.</summary>
    private ChecksumVerdict? DropBefore(int tick)
    {
        ChecksumVerdict? stall = null;
        foreach (var old in waiting.Keys.TakeWhile(key => key < tick).ToList())
        {
            stall ??= ChecksumVerdict.Stall(old, MissingFrom(waiting[old]));
            waiting.Remove(old);
        }
        return stall;
    }
}
