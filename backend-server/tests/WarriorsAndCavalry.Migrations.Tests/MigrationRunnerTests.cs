using DbUp.Engine;
using Npgsql;

namespace WarriorsAndCavalry.Migrations.Tests;

public sealed class MigrationRunnerTests(PostgresContainer postgres)
{
    private const string Unreachable = "Host=127.0.0.1;Port=1;Database=game;Username=x;Password=x;Timeout=2";

    [Fact]
    public async Task Run_EmptyDatabase_AppliesInitial()
    {
        var cs = postgres.NewDatabaseConnectionString();

        var result = MigrationRunner.Run(cs, TextWriter.Null);

        Assert.True(result.Successful, result.Error?.ToString());
        var applied = await QueryStringsAsync(cs, "SELECT scriptname FROM public.schemaversions");
        Assert.Single(applied, name => name.EndsWith("0001_Initial.sql", StringComparison.Ordinal));
        Assert.Single(applied);
    }

    [Fact]
    public void Run_Twice_SecondRunExecutesNothing()
    {
        var cs = postgres.NewDatabaseConnectionString();
        MigrationRunner.Run(cs, TextWriter.Null);

        var second = MigrationRunner.Run(cs, TextWriter.Null);

        Assert.True(second.Successful, second.Error?.ToString());
        Assert.Empty(second.Scripts);
    }

    [Fact]
    public void Run_UnreachableDatabase_Fails()
    {
        var result = MigrationRunner.Run(Unreachable, TextWriter.Null);

        Assert.False(result.Successful);
    }

    [Fact]
    public async Task Run_FailingScript_RollsBackTheWholeRun()
    {
        var cs = postgres.NewDatabaseConnectionString();
        SqlScript[] scripts =
        [
            new("0001_a.sql", "CREATE TABLE rollback_probe(id int);"),
            new("0002_b.sql", "SELECT * FROM no_such_table;"),
        ];

        var result = MigrationRunner.Run(cs, TextWriter.Null, scripts);

        Assert.False(result.Successful);
        Assert.Equal([""], await QueryStringsAsync(cs, "SELECT coalesce(to_regclass('public.rollback_probe')::text, '')"));
        var journal = await QueryStringsAsync(cs,
            "SELECT coalesce(to_regclass('public.schemaversions')::text, '')");
        if (journal[0] != "")
        {
            Assert.Empty(await QueryStringsAsync(cs, "SELECT scriptname FROM public.schemaversions"));
        }
    }

    private static async Task<List<string>> QueryStringsAsync(string connectionString, string sql)
    {
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await using var reader = await command.ExecuteReaderAsync();
        var values = new List<string>();
        while (await reader.ReadAsync())
        {
            values.Add(reader.GetString(0));
        }
        return values;
    }
}
