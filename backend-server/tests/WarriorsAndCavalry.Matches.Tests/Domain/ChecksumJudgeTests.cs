using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Matches.Domain;

namespace WarriorsAndCavalry.Matches.Tests.Domain;

public sealed class ChecksumJudgeTests
{
    // Two players, a window of 600 ticks (600 turns of 1 tick), reports every 20 ticks.
    private readonly ChecksumJudge judge = new([0, 1], 600);

    [Fact]
    public void ReportOutsideWindow_StallsTheIncompleteTick()
    {
        Assert.Null(judge.Report(0, 20, 7));

        var verdict = judge.Report(0, 640, 7);

        Assert.NotNull(verdict);
        Assert.Equal(20, verdict.StalledTick);
        Assert.Equal([1], verdict.MissingSlots);
        Assert.Null(verdict.Differing);
    }

    [Fact]
    public void LateReportInsideWindow_IsNoStall()
    {
        Assert.Null(judge.Report(0, 20, 7));
        Assert.Null(judge.Report(0, 600, 7));

        Assert.Null(judge.Report(1, 20, 7));
        Assert.Equal(20, judge.LastComparedTick);
    }

    [Fact]
    public void AfterAPlayerLeft_TheOthersAreCompared_WithoutThem()
    {
        var three = new ChecksumJudge([0, 2, 3], 600);
        three.Report(0, 20, 7);
        three.Report(3, 20, 7);

        three.Remove(2);

        Assert.Null(three.Report(0, 640, 7));
        var verdict = three.Report(3, 640, 8);
        Assert.Equal([new SlotChecksum(0, 7), new SlotChecksum(3, 8)], verdict!.Differing);
    }

    [Fact]
    public void DifferentChecksums_StillDesync()
    {
        judge.Report(1, 40, 9);

        var verdict = judge.Report(0, 40, 7);

        Assert.NotNull(verdict);
        Assert.Null(verdict.StalledTick);
        Assert.Equal([new SlotChecksum(0, 7), new SlotChecksum(1, 9)], verdict.Differing);
    }
}
