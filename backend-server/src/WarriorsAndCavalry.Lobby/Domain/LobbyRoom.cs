using WarriorsAndCavalry.Contracts.Lobby;
using WarriorsAndCavalry.Contracts.Matches;
using WarriorsAndCavalry.Shared.Players;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Lobby.Domain;

/// <summary>
/// One open lobby: its name and map, and a row per player, people and computers, each on a castle site and in a team.
/// The host has row 0. The rules answer null for yes. Not thread-safe: <c>LobbyRegistry</c> touches it only under its lock.
/// </summary>
internal sealed class LobbyRoom
{
    private readonly LobbySeat?[] rows;
    private int capacity;
    private int revision;

    /// <summary>A lobby with <paramref name="host"/> alone in it, for up to <paramref name="maxPlayers"/> players.</summary>
    public LobbyRoom(Guid id, string name, uint seed, Player host, int maxPlayers)
    {
        Id = id;
        Name = name;
        Seed = seed;
        Host = host;
        capacity = maxPlayers;
        rows = new LobbySeat?[maxPlayers];
        rows[0] = new LobbySeat(0, 1, host, null);
    }

    public Guid Id { get; }

    public string Name { get; }

    public uint Seed { get; private set; }

    public Player Host { get; }

    public bool IsFull => Seats.Count() >= capacity;

    /// <summary>The people, in row order.</summary>
    public IReadOnlyList<Player> Members => [.. Seats.Select(seat => seat.Player).OfType<Player>()];

    public IReadOnlyList<PlayerId> PlayerIds => [.. Members.Select(member => member.Id)];

    /// <summary>The taken rows, people and computers, in row order.</summary>
    public IEnumerable<LobbySeat> Seats => rows.OfType<LobbySeat>();

    /// <summary>Puts <paramref name="player"/> in the first free row, site and team; the lobby must not be full.</summary>
    public void Add(Player player)
    {
        if (IsFull) throw new InvalidOperationException("The lobby is full.");
        rows[Array.IndexOf(rows, null)] = NewSeat(player, null);
        revision++;
    }

    /// <summary>Frees <paramref name="player"/>'s row.</summary>
    public void Remove(PlayerId player)
    {
        var row = RowOf(player);
        if (row < 0) return;
        rows[row] = null;
        revision++;
    }

    /// <summary>
    /// Moves the player of <paramref name="row"/> to site <paramref name="slot"/>. A computer there takes the site
    /// left behind; another person keeps theirs.
    /// </summary>
    public OperationError? Move(PlayerId by, int row, int slot)
    {
        if (!MayChange(by, row)) return OperationErrors.NotYourSeat;
        if (slot < 0 || slot >= capacity) return OperationErrors.SiteTaken;
        var other = Array.FindIndex(rows, seat => seat?.Slot == slot);
        if (other >= 0 && rows[other]!.Player is { } holder && holder.Id != by) return OperationErrors.SiteTaken;
        if (other >= 0) rows[other] = rows[other]! with { Slot = rows[row]!.Slot };
        rows[row] = rows[row]! with { Slot = slot };
        return Changed();
    }

    /// <summary>Puts the player of <paramref name="row"/> in <paramref name="team"/>.</summary>
    public OperationError? SetTeam(PlayerId by, int row, int team)
    {
        if (!MayChange(by, row) || team < 1 || team > rows.Length) return OperationErrors.NotYourSeat;
        rows[row] = rows[row]! with { Team = team };
        return Changed();
    }

    /// <summary>
    /// Adds a computer in an empty <paramref name="row"/>, changes the level of the one there, or with a null
    /// <paramref name="level"/> removes it. For the host only.
    /// </summary>
    public OperationError? SetComputer(PlayerId by, int row, ComputerLevel? level)
    {
        if (by != Host.Id) return OperationErrors.NotHost;
        if (row < 0 || row >= rows.Length || rows[row] is { Player: not null }) return OperationErrors.NotYourSeat;
        if (level is null) rows[row] = null;
        else if (rows[row] is { } seat) rows[row] = seat with { Computer = level };
        else if (IsFull) return OperationErrors.LobbyFull;
        else rows[row] = NewSeat(null, level);
        return Changed();
    }

    /// <summary>
    /// Changes the map to <paramref name="seed"/>, which has <paramref name="sites"/> castle sites. The last computers go
    /// when there are too many players for it; refused when there are too many people. For the host only.
    /// </summary>
    public OperationError? SetMap(PlayerId by, uint seed, int sites)
    {
        if (by != Host.Id) return OperationErrors.NotHost;
        sites = Math.Min(sites, rows.Length);
        if (sites < Math.Max(2, Members.Count)) return OperationErrors.MapTooSmall;
        Seed = seed;
        capacity = sites;
        for (var row = rows.Length - 1; row > 0 && Seats.Count() > sites; row--)
            if (rows[row] is { Player: null }) rows[row] = null;
        for (var row = 0; row < rows.Length; row++)
            if (rows[row] is { } seat && seat.Slot >= sites) rows[row] = seat with { Slot = FreeSlot() };
        return Changed();
    }

    /// <summary>Why its match cannot start now: fewer than two players, or one team only; else null.</summary>
    public OperationError? StartProblem()
    {
        if (Seats.Count() < 2) return OperationErrors.NotEnoughPlayers;
        return Seats.Select(seat => seat.Team).Distinct().Count() < 2 ? OperationErrors.OneTeamOnly : null;
    }

    public LobbyView View() => new(
        Id, revision, Name, Seed, Host.Id.Value, Host.BuildId, capacity,
        [.. Rows().Where(each => each.Seat.Player is not null).Select(each =>
            new LobbyMember(each.Seat.Player!.Id.Value, each.Seat.Player.DisplayName, each.Row, each.Seat.Slot, each.Seat.Team))],
        [.. Rows().Where(each => each.Seat.Computer is not null).Select(each =>
            new LobbyComputer(each.Row, each.Seat.Slot, each.Seat.Team, each.Seat.Computer!.Value))]);

    public LobbySummary Summary() => new(Id, Name, Host.DisplayName, Host.BuildId, Seats.Count(), capacity);

    /// <summary>Counts a change made; the answer of a rule that allowed it.</summary>
    private OperationError? Changed()
    {
        revision++;
        return null;
    }

    private IEnumerable<(int Row, LobbySeat Seat)> Rows() =>
        rows.Select((seat, row) => (row, seat)).Where(each => each.seat is not null).Select(each => (each.row, each.seat!));

    private int RowOf(PlayerId player) => Array.FindIndex(rows, seat => seat?.Player?.Id == player);

    /// <summary>Whether <paramref name="by"/> may change <paramref name="row"/>: their own, and for the host every computer's.</summary>
    private bool MayChange(PlayerId by, int row) =>
        row >= 0 && row < rows.Length && rows[row] is { } seat && (seat.Player is { } player ? player.Id == by : by == Host.Id);

    private LobbySeat NewSeat(Player? player, ComputerLevel? computer) =>
        new(FreeSlot(), FirstFree(seat => seat.Team, from: 1), player, computer);

    private int FreeSlot() => FirstFree(seat => seat.Slot, from: 0);

    /// <summary>The lowest number from <paramref name="from"/> that no seat has as its <paramref name="number"/>.</summary>
    private int FirstFree(Func<LobbySeat, int> number, int from)
    {
        var taken = Seats.Select(number).ToHashSet();
        while (taken.Contains(from)) from++;
        return from;
    }
}
