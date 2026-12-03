using WarriorsAndCavalry.Migrations;

// Applies the database migrations and exits: 0 on success (also when nothing is pending), 1 on any failure.
// The connection string is ConnectionStrings:gamedb, from an environment variable (ConnectionStrings__gamedb),
// which Aspire's WithReference and the Compose file set.
var connectionString = Environment.GetEnvironmentVariable("ConnectionStrings__gamedb");
if (string.IsNullOrWhiteSpace(connectionString))
{
    Console.Error.WriteLine("[error] ConnectionStrings__gamedb is not set.");
    return 1;
}

// Compose starts this as soon as the Postgres container starts, which can be before Postgres listens.
if (!DatabaseWaiter.WaitUntilReachable(connectionString, TimeSpan.FromSeconds(60), Console.Out))
{
    return 1;
}

return MigrationRunner.Run(connectionString, Console.Out).Successful ? 0 : 1;
