using Microsoft.EntityFrameworkCore;

namespace WarriorsAndCavalry.Server.Persistence;

/// <summary>
/// The server's single EF Core context. It maps tables that the SQL scripts in the Migrations project create; it never
/// creates or changes the schema itself. Features add their tables through their own
/// <see cref="IEntityTypeConfiguration{TEntity}"/> classes.
/// </summary>
/// <param name="options">The options Aspire's Npgsql integration configures.</param>
public sealed class GameDb(DbContextOptions<GameDb> options) : DbContext(options)
{
    /// <inheritdoc />
    protected override void OnModelCreating(ModelBuilder modelBuilder) =>
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(GameDb).Assembly);
}
