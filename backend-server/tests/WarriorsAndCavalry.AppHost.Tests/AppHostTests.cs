using System.Net;
using Aspire.Hosting;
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
}
