using System.Diagnostics;
using Npgsql;

namespace WarriorsAndCavalry.Migrations;

/// <summary>
/// Waits for the Postgres server to accept connections. A container orchestrator (Docker Compose) may start the
/// migrations as soon as the Postgres container starts, before Postgres listens; call
/// <see cref="WaitUntilReachable"/> before <see cref="MigrationRunner.Run(string, TextWriter)"/>.
/// </summary>
public static class DatabaseWaiter
{
    private static readonly TimeSpan RetryDelay = TimeSpan.FromSeconds(1);

    /// <summary>
    /// Tries to open a connection to the server's <c>postgres</c> maintenance database (the game database may not
    /// exist yet) until one succeeds or <paramref name="timeout"/> has passed.
    /// </summary>
    /// <param name="connectionString">The Npgsql connection string of the game database.</param>
    /// <param name="timeout">How long to keep trying.</param>
    /// <param name="log">Where each failed attempt is reported.</param>
    /// <returns>Whether the server became reachable in time.</returns>
    public static bool WaitUntilReachable(string connectionString, TimeSpan timeout, TextWriter log)
    {
        var maintenance = new NpgsqlConnectionStringBuilder(connectionString) { Database = "postgres", Pooling = false }
            .ConnectionString;
        var watch = Stopwatch.StartNew();
        while (true)
        {
            try
            {
                using var connection = new NpgsqlConnection(maintenance);
                connection.Open();
                return true;
            }
            catch (NpgsqlException ex)
            {
                if (watch.Elapsed >= timeout)
                {
                    log.WriteLine($"[error] Postgres still unreachable after {timeout.TotalSeconds:0} s: {ex.Message}");
                    return false;
                }
                log.WriteLine($"[info] Waiting for Postgres: {ex.Message}");
                Thread.Sleep(RetryDelay);
            }
        }
    }
}
