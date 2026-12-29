using WarriorsAndCavalry.Contracts.Lobby;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Lobby.Application;
using WarriorsAndCavalry.Lobby.Domain;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Lobby.Tests.Application;

/// <summary>Who may change which seat of a lobby: castle sites, teams, computers and the map.</summary>
public sealed class LobbySeatsTests
{
    private readonly LobbyRegistry registry = new(maxPlayers: 4, maxOpenLobbies: 2);
    private readonly Player ann = new(PlayerId.New(), "Ann", "abc123");
    private readonly Player bob = new(PlayerId.New(), "Bob", "abc123");
    private readonly Player cid = new(PlayerId.New(), "Cid", "abc123");
    private readonly Guid lobbyId;

    /// <summary>Ann hosts, on row 0; Bob joined, on row 1.</summary>
    public LobbySeatsTests()
    {
        lobbyId = registry.Create(ann, "", 1).Value!.LobbyId;
        registry.Join(bob, lobbyId);
    }

    private OperationResult<LobbyView> Move(Player by, int row, int slot) => registry.Change(by.Id, lobby => lobby.Move(by.Id, row, slot));

    private OperationResult<LobbyView> Team(Player by, int row, int team) => registry.Change(by.Id, lobby => lobby.SetTeam(by.Id, row, team));

    private OperationResult<LobbyView> Computer(Player by, int row, ComputerLevel? level) =>
        registry.Change(by.Id, lobby => lobby.SetComputer(by.Id, row, level));

    private OperationResult<LobbyView> Map(Player by, uint seed, int sites) => registry.Change(by.Id, lobby => lobby.SetMap(by.Id, seed, sites));

    [Fact]
    public void Everyone_StartsOnTheirOwnSite_InTheirOwnTeam()
    {
        var members = registry.Join(cid, lobbyId).Value!.Members;

        Assert.Equal([(0, 0, 1), (1, 1, 2), (2, 2, 3)], members.Select(member => (member.Row, member.Slot, member.Team)));
    }

    [Fact]
    public void APlayer_MovesToAFreeSite_ButNotOntoAnotherPersonOrOffTheMap()
    {
        Assert.Equal(3, Move(bob, 1, 3).Value!.Members[1].Slot);
        Assert.Equal(OperationErrors.SiteTaken, Move(bob, 1, 0).Error);
        Assert.Equal(OperationErrors.SiteTaken, Move(bob, 1, 4).Error);
        Assert.Equal(OperationErrors.SiteTaken, Move(bob, 1, -1).Error);
    }

    [Fact]
    public void OnlyFreeSites_CanBeMovedTo_AlsoNextToComputers()
    {
        Computer(ann, 2, ComputerLevel.Hard);

        Assert.Equal(OperationErrors.SiteTaken, Move(bob, 1, 2).Error);
        Assert.Equal(OperationErrors.SiteTaken, Move(ann, 0, 2).Error);
        Assert.Equal(OperationErrors.SiteTaken, Move(ann, 2, 0).Error);
        Assert.Equal(3, Assert.Single(Move(ann, 2, 3).Value!.Computers).Slot);
        Assert.Equal(2, Move(bob, 1, 2).Value!.Members[1].Slot);
    }

    [Fact]
    public void Nobody_ChangesAnotherPersonsSeat_AndOnlyTheHostAComputers()
    {
        Computer(ann, 2, ComputerLevel.Easy);

        Assert.Equal(OperationErrors.NotYourSeat, Move(ann, 1, 3).Error);
        Assert.Equal(OperationErrors.NotYourSeat, Team(bob, 0, 2).Error);
        Assert.Equal(OperationErrors.NotYourSeat, Team(bob, 2, 1).Error);
        Assert.Equal(OperationErrors.NotYourSeat, Team(ann, 3, 1).Error);
        Assert.Equal(OperationErrors.NotYourSeat, Team(ann, 9, 1).Error);
        Assert.Equal(OperationErrors.NotYourSeat, Team(ann, 0, 5).Error);
        Assert.Equal(1, Assert.Single(Team(ann, 2, 1).Value!.Computers).Team);
    }

    [Fact]
    public void TheHost_AddsChangesAndRemovesComputers()
    {
        Assert.Equal(OperationErrors.NotHost, Computer(bob, 2, ComputerLevel.Easy).Error);
        Assert.Equal(OperationErrors.NotYourSeat, Computer(ann, 1, null).Error);

        Assert.Equal([new LobbyComputer(3, 2, 3, ComputerLevel.Easy)], Computer(ann, 3, ComputerLevel.Easy).Value!.Computers);
        Assert.Equal([new LobbyComputer(3, 2, 3, ComputerLevel.Hard)], Computer(ann, 3, ComputerLevel.Hard).Value!.Computers);
        Assert.Equal(3, Assert.Single(registry.Summaries()).Players);
        Assert.Empty(Computer(ann, 3, null).Value!.Computers);
    }

    [Fact]
    public void ALobbyFullOfComputers_TakesNobodyElse()
    {
        Computer(ann, 2, ComputerLevel.Easy);
        Computer(ann, 3, ComputerLevel.Easy);

        Assert.Equal(OperationErrors.LobbyFull, registry.Join(cid, lobbyId).Error);
    }

    [Fact]
    public void ASmallerMap_DropsTheLastComputers_AndBringsEveryoneOntoIt()
    {
        Computer(ann, 2, ComputerLevel.Easy);
        Computer(ann, 3, ComputerLevel.Hard);
        Move(bob, 1, 3);

        var view = Map(ann, 77, 3).Value!;

        Assert.Equal((77u, 3), (view.Seed, view.Capacity));
        Assert.Equal(ComputerLevel.Easy, Assert.Single(view.Computers).Level);
        Assert.Equal([0, 1, 2], view.Members.Select(member => member.Slot).Concat(view.Computers.Select(computer => computer.Slot)).Order());
    }

    [Fact]
    public void AMap_IsTheHostsToChoose_WithRoomForEveryPerson()
    {
        registry.Join(cid, lobbyId);

        Assert.Equal(OperationErrors.NotHost, Map(bob, 77, 4).Error);
        Assert.Equal(OperationErrors.MapTooSmall, Map(ann, 77, 2).Error);
        Assert.Equal(4, Map(ann, 77, int.MaxValue).Value!.Capacity);
    }

    [Fact]
    public void EveryChange_RaisesTheRevision_AndARefusedOneDoesNot()
    {
        var first = Team(ann, 0, 3).Value!.Revision;
        Move(ann, 1, 3);

        Assert.Equal(first + 1, Team(ann, 0, 1).Value!.Revision);
    }

    [Fact]
    public void Start_NeedsTwoTeams_AndTakesEverySeatAlong()
    {
        Team(bob, 1, 1);
        Assert.Equal(OperationErrors.OneTeamOnly, registry.Start(ann.Id).Error);
        Computer(ann, 2, ComputerLevel.Medium);

        var started = registry.Start(ann.Id).Value!;

        Assert.Equal(
            [new LobbySeat(0, 1, ann, null), new LobbySeat(1, 1, bob, null), new LobbySeat(2, 2, null, ComputerLevel.Medium)],
            started.Seats);
    }

    [Fact]
    public void ALoneHost_PlaysAgainstAComputer()
    {
        registry.Leave(bob.Id);
        Computer(ann, 1, ComputerLevel.Easy);

        Assert.True(registry.Start(ann.Id).Success);
    }

    [Fact]
    public void AChange_OutsideALobby_IsLobbyGone()
    {
        Assert.Equal(OperationErrors.LobbyGone, Team(cid, 0, 1).Error);
    }
}
