using System.Net.NetworkInformation;
using Aspire.Hosting;
using Aspire.Hosting.Testing;

[assembly: AssemblyFixture(typeof(WarriorsAndCavalry.AppHost.Tests.AppHostFixture))]

namespace WarriorsAndCavalry.AppHost.Tests;

/// <summary>The whole AppHost, started once for every test in the assembly.</summary>
public sealed class AppHostFixture : IAsyncLifetime
{
    public static readonly TimeSpan StartTimeout = TimeSpan.FromMinutes(3);

    /// <summary>The game's fixed dev port (package.json: vite --port 5180 --strictPort).</summary>
    public const int GamePort = 5180;

    public DistributedApplication App { get; private set; } = null!;

    /// <summary>
    /// Whether something (a dev server started by hand?) already listened on <see cref="GamePort"/> before the
    /// AppHost started. If so, the AppHost's own Vite exits on --strictPort and port 5180 answers from elsewhere.
    /// </summary>
    public bool GamePortWasBusy { get; private set; }

    public async ValueTask InitializeAsync()
    {
        GamePortWasBusy = IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners()
            .Any(endpoint => endpoint.Port == GamePort);
        using var cancel = new CancellationTokenSource(StartTimeout);
        var builder = await DistributedApplicationTestingBuilder.CreateAsync<Projects.WarriorsAndCavalry_AppHost>(
            ["--AppHost:Ephemeral=true"], cancel.Token);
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
