using System.Diagnostics;

namespace WarriorsAndCavalry.Migrations.Tests;

public sealed class DatabaseWaiterTests(PostgresContainer postgres)
{
    private const string Unreachable = "Host=127.0.0.1;Port=1;Database=game;Username=x;Password=x;Timeout=1";

    [Fact]
    public void WaitUntilReachable_ServerUp_ReturnsTrueEvenBeforeTheDatabaseExists()
    {
        var reachable = DatabaseWaiter.WaitUntilReachable(
            postgres.NewDatabaseConnectionString(), TimeSpan.FromSeconds(10), TextWriter.Null);

        Assert.True(reachable);
    }

    [Fact]
    public void WaitUntilReachable_ServerDown_ReturnsFalseAfterTheTimeout()
    {
        var watch = Stopwatch.StartNew();

        var reachable = DatabaseWaiter.WaitUntilReachable(Unreachable, TimeSpan.FromSeconds(3), TextWriter.Null);

        Assert.False(reachable);
        Assert.InRange(watch.Elapsed, TimeSpan.FromSeconds(3), TimeSpan.FromSeconds(15));
    }
}
