namespace WarriorsAndCavalry.Server.QuickMatch;

/// <summary>
/// The temporary quick match: pairs the first two waiting players. Replaced by the lobby in phase 4 of the multiplayer
/// roadmap. <c>Program.cs</c> calls <see cref="AddQuickMatch"/>; it has no endpoints of its own (the hub calls it).
/// </summary>
public static class QuickMatchFeature
{
    /// <summary>Registers the quick match queue.</summary>
    /// <param name="services">The server's services.</param>
    /// <returns>The same services, for chaining.</returns>
    public static IServiceCollection AddQuickMatch(this IServiceCollection services)
    {
        services.AddSingleton<IQuickMatchService, QuickMatchQueue>();
        return services;
    }
}
