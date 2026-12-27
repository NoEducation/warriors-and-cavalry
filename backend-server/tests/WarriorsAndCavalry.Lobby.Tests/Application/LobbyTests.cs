using WarriorsAndCavalry.Lobby.Application;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Lobby.Tests.Application;

/// <summary>The lobby rules, on the registry as a plain class.</summary>
public sealed class LobbyTests
{
    private readonly LobbyRegistry registry = new(maxPlayers: 2, maxOpenLobbies: 2);
    private readonly Player ann = new(PlayerId.New(), "Ann", "abc123");
    private readonly Player bob = new(PlayerId.New(), "Bob", "abc123");
    private readonly Player cid = new(PlayerId.New(), "Cid", "abc123");

    [Fact]
    public void Create_PutsTheHostInSlotZero_AndListsTheLobby()
    {
        var lobby = registry.Create(ann, "Evening", 4711).Value!;

        Assert.Equal(("Evening", 4711u, ann.Id.Value, "abc123", 2), (lobby.Name, lobby.Seed, lobby.HostPlayerId, lobby.HostBuildId, lobby.Capacity));
        Assert.Equal([(ann.Id.Value, "Ann", 0)], lobby.Members.Select(m => (m.PlayerId, m.DisplayName, m.Slot)));
        var summary = Assert.Single(registry.Summaries());
        Assert.Equal((lobby.LobbyId, "Ann", 1, 2), (summary.LobbyId, summary.HostName, summary.Players, summary.Capacity));
    }

    [Theory]
    [InlineData("", "Ann's game")]
    [InlineData("   ", "Ann's game")]
    [InlineData("  Night  ", "Night")]
    [InlineData("a very long lobby name that goes on and on and on", "a very long lobby name that goes on and ")]
    public void Create_CleansTheName(string name, string expected)
    {
        Assert.Equal(expected, registry.Create(ann, name, 1).Value!.Name);
    }

    [Fact]
    public void Create_PastTheMaxOpenLobbies_IsServerFull()
    {
        registry.Create(ann, "", 1);
        registry.Create(bob, "", 2);

        Assert.Equal(OperationErrors.ServerFull, registry.Create(cid, "", 3).Error);
        registry.Leave(ann.Id);
        Assert.True(registry.Create(cid, "", 3).Success);
    }

    [Fact]
    public void Create_WhileInALobby_IsRefused()
    {
        registry.Create(ann, "", 1);

        Assert.Equal(OperationErrors.AlreadyInLobby, registry.Create(ann, "", 2).Error);
    }

    [Fact]
    public void Join_TakesSlotOne_ThenTheLobbyIsFull()
    {
        var id = registry.Create(ann, "", 1).Value!.LobbyId;

        var joined = registry.Join(bob, id).Value!;

        Assert.Equal([0, 1], joined.Members.Select(m => m.Slot));
        Assert.Equal(OperationErrors.LobbyFull, registry.Join(cid, id).Error);
    }

    [Fact]
    public void Join_IsRefused_ForAnotherBuild_AGoneLobby_OrWhileInALobby()
    {
        var id = registry.Create(ann, "", 1).Value!.LobbyId;
        var other = registry.Create(cid, "", 2).Value!.LobbyId;

        Assert.Equal(OperationErrors.BuildMismatch, registry.Join(bob with { BuildId = "def456" }, id).Error);
        Assert.Equal(OperationErrors.LobbyGone, registry.Join(bob, Guid.NewGuid()).Error);
        Assert.Equal(OperationErrors.AlreadyInLobby, registry.Join(cid, id).Error);
        Assert.Equal(OperationErrors.AlreadyInLobby, registry.Join(ann, other).Error);
    }

    [Fact]
    public void AGuestLeaving_FreesTheirSlot_ForTheNextJoiner()
    {
        var id = registry.Create(ann, "", 1).Value!.LobbyId;
        registry.Join(bob, id);

        var left = registry.Leave(bob.Id)!;

        Assert.False(left.Closed);
        Assert.Equal([ann.Id], left.Remaining);
        Assert.Equal([1, 2], [Assert.Single(registry.Summaries()).Players, registry.Join(cid, id).Value!.Members.Count]);
    }

    [Fact]
    public void TheHostLeaving_ClosesTheLobby_AndFreesItsMembers()
    {
        var id = registry.Create(ann, "", 1).Value!.LobbyId;
        registry.Join(bob, id);

        var left = registry.Leave(ann.Id)!;

        Assert.True(left.Closed);
        Assert.Equal([bob.Id], left.Remaining);
        Assert.Empty(registry.Summaries());
        Assert.Null(registry.Leave(bob.Id));
        Assert.NotNull(registry.Create(bob, "", 2).Value);
    }

    [Fact]
    public void Leave_OutsideALobby_ChangesNothing()
    {
        Assert.Null(registry.Leave(ann.Id));
    }

    [Fact]
    public void Start_IsForTheHost_WithTwoPlayers_AndClosesTheLobby()
    {
        var id = registry.Create(ann, "", 4711).Value!.LobbyId;
        Assert.Equal(OperationErrors.NotEnoughPlayers, registry.Start(ann.Id).Error);
        registry.Join(bob, id);
        Assert.Equal(OperationErrors.NotHost, registry.Start(bob.Id).Error);
        Assert.Equal(OperationErrors.LobbyGone, registry.Start(cid.Id).Error);

        var started = registry.Start(ann.Id).Value!;

        Assert.Equal(4711u, started.Seed);
        Assert.Equal([ann, bob], started.Members);
        Assert.Empty(registry.Summaries());
        Assert.NotNull(registry.Create(bob, "", 2).Value);
    }
}
