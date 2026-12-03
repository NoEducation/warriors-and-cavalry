using System.Net;
using Aspire.Hosting;
using Aspire.Hosting.ApplicationModel;
using Aspire.Hosting.Testing;

namespace WarriorsAndCavalry.AppHost.Tests;

public sealed class AppHostTests(AppHostFixture fixture)
{
    [Fact]
    public async Task Server_BecomesHealthy()
    {
        using var cancel = CancellationTokenSource.CreateLinkedTokenSource(TestContext.Current.CancellationToken);
        cancel.CancelAfter(AppHostFixture.StartTimeout);

        await fixture.App.ResourceNotifications.WaitForResourceHealthyAsync("server", cancel.Token);
        var response = await fixture.App.CreateHttpClient("server").GetAsync("/health", cancel.Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Game_ProxiesHubNegotiate()
    {
        var gameEngine = FindGameEngine();
        if (!Directory.Exists(Path.Combine(gameEngine, "node_modules")))
        {
            Assert.Skip("game-engine/node_modules missing; run npm install in game-engine/");
        }

        using var cancel = CancellationTokenSource.CreateLinkedTokenSource(TestContext.Current.CancellationToken);
        cancel.CancelAfter(AppHostFixture.StartTimeout);
        await fixture.App.ResourceNotifications.WaitForResourceAsync("game", KnownResourceStates.Running, cancel.Token);
        using var http = new HttpClient { BaseAddress = new Uri("http://localhost:5180") };

        var page = await RetryUntilAnswerAsync(() => http.GetAsync("/", cancel.Token), cancel.Token);
        var negotiate = await http.PostAsync("/hubs/game/negotiate?negotiateVersion=1", null, cancel.Token);

        Assert.Equal(HttpStatusCode.OK, page.StatusCode);
        Assert.Equal(HttpStatusCode.OK, negotiate.StatusCode);
        Assert.Contains("connectionToken", await negotiate.Content.ReadAsStringAsync(cancel.Token));
    }

    /// <summary>The Vite server needs a moment after its process starts; retry until it answers at all.</summary>
    private static async Task<HttpResponseMessage> RetryUntilAnswerAsync(
        Func<Task<HttpResponseMessage>> send, CancellationToken cancel)
    {
        while (true)
        {
            try
            {
                return await send();
            }
            catch (HttpRequestException)
            {
                await Task.Delay(TimeSpan.FromSeconds(1), cancel);
            }
        }
    }

    private static string FindGameEngine()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            var candidate = Path.Combine(dir.FullName, "game-engine");
            if (Directory.Exists(candidate))
            {
                return candidate;
            }
        }
        throw new DirectoryNotFoundException("No game-engine/ folder above " + AppContext.BaseDirectory);
    }
}
