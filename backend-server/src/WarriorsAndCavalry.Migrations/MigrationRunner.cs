using System.Reflection;
using DbUp;
using DbUp.Engine;

namespace WarriorsAndCavalry.Migrations;

/// <summary>
/// Applies the SQL scripts embedded from <c>Scripts/</c> to the game database with DbUp. Called once by
/// <c>Program.cs</c>; the tests call it directly.
/// </summary>
public static class MigrationRunner
{
    /// <summary>
    /// Creates the database if it is missing, then applies every embedded script not yet in DbUp's journal
    /// (<c>public.schemaversions</c>, keyed by the bare file name such as <c>0001_Initial.sql</c>), in name order, in one
    /// transaction. Never throws: a failure, including an
    /// unreachable server, comes back as an unsuccessful result.
    /// </summary>
    /// <param name="connectionString">The Npgsql connection string of the game database.</param>
    /// <param name="log">Where progress is written.</param>
    /// <returns>DbUp's result: whether it succeeded, the scripts it ran, and the error if any.</returns>
    public static DatabaseUpgradeResult Run(string connectionString, TextWriter log) =>
        Run(connectionString, log, EmbeddedScripts());

    /// <summary>The same run with the given scripts instead of the embedded ones; for tests.</summary>
    internal static DatabaseUpgradeResult Run(string connectionString, TextWriter log, IEnumerable<SqlScript> scripts)
    {
        var upgradeLog = new TextWriterUpgradeLog(log);
        try
        {
            EnsureDatabase.For.PostgresqlDatabase(connectionString, upgradeLog);
            return DeployChanges.To
                .PostgresqlDatabase(connectionString)
                .WithScripts(scripts)
                .WithTransaction()
                .LogTo(upgradeLog)
                .Build()
                .PerformUpgrade();
        }
        catch (Exception ex)
        {
            upgradeLog.LogError(ex, "Migration failed before any script ran.");
            return new DatabaseUpgradeResult([], false, ex, null);
        }
    }

    private static IEnumerable<SqlScript> EmbeddedScripts()
    {
        var assembly = Assembly.GetExecutingAssembly();
        foreach (var name in assembly.GetManifestResourceNames()
                     .Where(n => n.EndsWith(".sql", StringComparison.OrdinalIgnoreCase))
                     .Order(StringComparer.Ordinal))
        {
            using var reader = new StreamReader(assembly.GetManifestResourceStream(name)!);
            yield return new SqlScript(name, reader.ReadToEnd());
        }
    }
}
