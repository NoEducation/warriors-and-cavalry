using System.Text.Json;
using WarriorsAndCavalry.Contracts.Lobby;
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
        var json = JsonSerializer.Serialize(new PlayerLeftNotice(Guid.Empty, 0, PlayerLeftReason.Left, true), ContractJson.Options);

        Assert.Contains("\"reason\":\"left\"", json);
    }

    [Fact]
    public void LobbyClosedReason_IsWrittenInCamelCase()
    {
        var json = JsonSerializer.Serialize(new LobbyClosedNotice(Guid.Empty, LobbyClosedReason.HostLeft), ContractJson.Options);

        Assert.Contains("\"reason\":\"hostLeft\"", json);
    }

    [Fact]
    public void ClientRequests_ReadTheGamesJson()
    {
        var hello = JsonSerializer.Deserialize<ClientHello>("""{"protocolVersion":2,"buildId":"3f2a9c1","displayName":"Tab A"}""", ContractJson.Options);
        var submit = JsonSerializer.Deserialize<SubmitCommandRequest>(
            $$$"""{"matchId":"{{{ProtocolFixtures.MatchId}}}","command":{"type":"demolish","objectId":9}}""", ContractJson.Options);
        var create = JsonSerializer.Deserialize<CreateLobbyRequest>("""{"name":"Evening","seed":4294967295}""", ContractJson.Options);
        var join = JsonSerializer.Deserialize<JoinLobbyRequest>(
            $$$"""{"lobbyId":"{{{ProtocolFixtures.LobbyId}}}"}""", ContractJson.Options);
        var report = JsonSerializer.Deserialize<ChecksumReport>(
            $$$"""{"matchId":"{{{ProtocolFixtures.MatchId}}}","tick":20,"checksum":4294967295}""", ContractJson.Options);

        Assert.Equal(new ClientHello(2, "3f2a9c1", "Tab A"), hello);
        Assert.Equal("""{"type":"demolish","objectId":9}""", submit!.Command.GetRawText());
        Assert.Equal(new ChecksumReport(ProtocolFixtures.MatchId, 20, uint.MaxValue), report);
        Assert.Equal(new CreateLobbyRequest("Evening", uint.MaxValue), create);
        Assert.Equal(new JoinLobbyRequest(ProtocolFixtures.LobbyId), join);
    }

    [Fact]
    public void LobbyChanges_ReadTheGamesJson()
    {
        Assert.Equal(new MoveSeatRequest(1, 3), JsonSerializer.Deserialize<MoveSeatRequest>("""{"row":1,"slot":3}""", ContractJson.Options));
        Assert.Equal(new SetTeamRequest(1, 2), JsonSerializer.Deserialize<SetTeamRequest>("""{"row":1,"team":2}""", ContractJson.Options));
        Assert.Equal(new SetComputerRequest(2, ComputerLevel.Medium),
            JsonSerializer.Deserialize<SetComputerRequest>("""{"row":2,"level":"medium"}""", ContractJson.Options));
        Assert.Equal(new SetComputerRequest(2, null),
            JsonSerializer.Deserialize<SetComputerRequest>("""{"row":2,"level":null}""", ContractJson.Options));
        Assert.Equal(new SetLobbyMapRequest(uint.MaxValue, 3),
            JsonSerializer.Deserialize<SetLobbyMapRequest>("""{"seed":4294967295,"capacity":3}""", ContractJson.Options));
    }
}
