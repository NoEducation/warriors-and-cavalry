namespace WarriorsAndCavalry.Server.Persistence;

/// <summary>
/// Registers the database. Call <see cref="AddPersistence"/> once from <c>Program.cs</c>.
/// </summary>
public static class PersistenceFeature
{
    /// <summary>The Aspire resource and connection-string name of the game database.</summary>
    public const string ConnectionName = "gamedb";

    /// <summary>
    /// Registers <see cref="GameDb"/> on Postgres through Aspire, with its health check, retries and tracing. The
    /// connection string is <c>ConnectionStrings:gamedb</c>, which Aspire supplies.
    /// </summary>
    /// <param name="builder">The server's host builder.</param>
    /// <returns>The same builder, for chaining.</returns>
    public static IHostApplicationBuilder AddPersistence(this IHostApplicationBuilder builder)
    {
        builder.AddNpgsqlDbContext<GameDb>(ConnectionName);
        return builder;
    }
}
