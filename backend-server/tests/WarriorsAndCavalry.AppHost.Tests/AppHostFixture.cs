using Aspire.Hosting;
using Aspire.Hosting.Testing;

[assembly: AssemblyFixture(typeof(WarriorsAndCavalry.AppHost.Tests.AppHostFixture))]

namespace WarriorsAndCavalry.AppHost.Tests;

/// <summary>The whole AppHost, started once for every test in the assembly.</summary>
public sealed class AppHostFixture : IAsyncLifetime
{
    public static readonly TimeSpan StartTimeout = TimeSpan.FromMinutes(3);

    public DistributedApplication App { get; private set; } = null!;

    public async ValueTask InitializeAsync()
    {
        using var cancel = new CancellationTokenSource(StartTimeout);
        var builder = await DistributedApplicationTestingBuilder.CreateAsync<Projects.WarriorsAndCavalry_AppHost>(
            cancel.Token);
        App = await builder.BuildAsync(cancel.Token);
        await App.StartAsync(cancel.Token);
    }

    public async ValueTask DisposeAsync()
    {
        if (App is not null)
        {
            await App.DisposeAsync();
        }
    }
}
