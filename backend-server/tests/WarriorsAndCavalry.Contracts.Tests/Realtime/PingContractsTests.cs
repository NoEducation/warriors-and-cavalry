using System.Text.Json;
using WarriorsAndCavalry.Contracts;
using WarriorsAndCavalry.Contracts.Realtime;

namespace WarriorsAndCavalry.Contracts.Tests.Realtime;

public sealed class PingContractsTests
{
    [Fact]
    public void PingRequest_SerialisesCamelCase()
    {
        var json = JsonSerializer.Serialize(new PingRequest("hi"), ContractJson.Options);

        Assert.Equal("""{"echo":"hi"}""", json);
    }

    [Fact]
    public void PongResponse_RoundTrips()
    {
        var pong = new PongResponse("hi", new DateTimeOffset(2026, 12, 3, 12, 0, 0, TimeSpan.Zero));

        var json = JsonSerializer.Serialize(pong, ContractJson.Options);
        var back = JsonSerializer.Deserialize<PongResponse>(json, ContractJson.Options);

        Assert.Equal(pong, back);
    }
}
