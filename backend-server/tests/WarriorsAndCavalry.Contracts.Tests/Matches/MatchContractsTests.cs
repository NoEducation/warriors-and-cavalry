using System.Text.Json;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Contracts.Realtime;

namespace WarriorsAndCavalry.Contracts.Tests.Matches;

public sealed class MatchContractsTests
{
    public static TheoryData<string> FixtureNames() => [.. ProtocolFixtures.Samples.Keys];

    [Theory]
    [MemberData(nameof(FixtureNames))]
    public void ServerMessage_SerialisesToItsFixture(string name)
    {
        var sample = ProtocolFixtures.Samples[name];
        var json = JsonSerializer.Serialize(sample, sample.GetType(), ContractJson.Options);
        var path = Path.Combine(ProtocolFixtures.Folder(), name);

        if (Environment.GetEnvironmentVariable("UPDATE_FIXTURES") == "1")
        {
            Directory.CreateDirectory(ProtocolFixtures.Folder());
            File.WriteAllText(path, json + "\n");
        }

        Assert.Equal(json, File.ReadAllText(path).TrimEnd('\r', '\n'));
    }

    [Theory]
    [MemberData(nameof(FixtureNames))]
    public void ServerMessage_RoundTrips(string name)
    {
        var sample = ProtocolFixtures.Samples[name];
        var json = JsonSerializer.Serialize(sample, sample.GetType(), ContractJson.Options);

        var back = JsonSerializer.Deserialize(json, sample.GetType(), ContractJson.Options);

        Assert.Equal(json, JsonSerializer.Serialize(back, sample.GetType(), ContractJson.Options));
    }

    [Fact]
    public void PlayerLeftReason_IsWrittenInLowerCase()
    {
        var json = JsonSerializer.Serialize(new PlayerLeftNotice(Guid.Empty, 0, PlayerLeftReason.Left), ContractJson.Options);

        Assert.Contains("\"reason\":\"left\"", json);
    }

    [Fact]
    public void ClientRequests_ReadTheGamesJson()
    {
        var hello = JsonSerializer.Deserialize<ClientHello>("""{"protocolVersion":1,"displayName":"Tab A"}""", ContractJson.Options);
        var submit = JsonSerializer.Deserialize<SubmitCommandRequest>(
            $$$"""{"matchId":"{{{ProtocolFixtures.MatchId}}}","command":{"type":"demolish","objectId":9}}""", ContractJson.Options);
        var report = JsonSerializer.Deserialize<ChecksumReport>(
            $$$"""{"matchId":"{{{ProtocolFixtures.MatchId}}}","tick":20,"checksum":4294967295}""", ContractJson.Options);

        Assert.Equal(new ClientHello(1, "Tab A"), hello);
        Assert.Equal("""{"type":"demolish","objectId":9}""", submit!.Command.GetRawText());
        Assert.Equal(new ChecksumReport(ProtocolFixtures.MatchId, 20, uint.MaxValue), report);
    }
}
