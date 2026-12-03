using Npgsql;
using Testcontainers.PostgreSql;

[assembly: AssemblyFixture(typeof(WarriorsAndCavalry.Migrations.Tests.PostgresContainer))]

namespace WarriorsAndCavalry.Migrations.Tests;

/// <summary>One Postgres container shared by every test in the assembly.</summary>
public sealed class PostgresContainer : IAsyncLifetime
{
    private readonly PostgreSqlContainer container = new PostgreSqlBuilder("postgres:17-alpine").Build();

    /// <summary>A connection string to a fresh database that does not exist yet, so each test starts empty.</summary>
    public string NewDatabaseConnectionString() =>
        new NpgsqlConnectionStringBuilder(container.GetConnectionString()) { Database = $"t_{Guid.NewGuid():N}" }
            .ConnectionString;

    public async ValueTask InitializeAsync() => await container.StartAsync();

    public async ValueTask DisposeAsync() => await container.DisposeAsync();
}
