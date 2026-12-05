using WarriorsAndCavalry.Contracts.Lobby;
using WarriorsAndCavalry.Server.Players;

namespace WarriorsAndCavalry.Server.Lobby;

/// <summary>
/// One open lobby: its name and seed, and its members by slot, the host in slot 0. Not thread-safe:
/// <see cref="LobbyRegistry"/> touches it only under its lock.
/// </summary>
internal sealed class LobbyRoom
{
    private readonly Player?[] slots;

    public LobbyRoom(Guid id, string name, uint seed, Player host, int capacity)
    {
        Id = id;
        Name = name;
        Seed = seed;
        Host = host;
        slots = new Player?[capacity];
        slots[0] = host;
    }

    public Guid Id { get; }

    public string Name { get; }

    public uint Seed { get; }

    public Player Host { get; }

    public int Count => slots.Count(slot => slot is not null);

    public bool IsFull => Count == slots.Length;

    /// <summary>The members in slot order.</summary>
    public IReadOnlyList<Player> Members => [.. slots.OfType<Player>()];

    public IReadOnlyList<PlayerId> PlayerIds => [.. Members.Select(member => member.Id)];

    public bool Has(PlayerId player) => slots.Any(slot => slot?.Id == player);

    /// <summary>Puts <paramref name="player"/> in the lowest free slot; the lobby must not be full.</summary>
    public void Add(Player player)
    {
        var free = Array.IndexOf(slots, null);
        if (free < 0) throw new InvalidOperationException("The lobby is full.");
        slots[free] = player;
    }

    /// <summary>Frees <paramref name="player"/>'s slot.</summary>
    public void Remove(PlayerId player)
    {
        var slot = Array.FindIndex(slots, each => each?.Id == player);
        if (slot >= 0) slots[slot] = null;
    }

    public LobbyView View() => new(
        Id, Name, Seed, Host.Id.Value, Host.BuildId, slots.Length,
        [.. slots.Select((player, slot) => (player, slot))
            .Where(each => each.player is not null)
            .Select(each => new LobbyMember(each.player!.Id.Value, each.player.DisplayName, each.slot))]);

    public LobbySummary Summary() => new(Id, Name, Host.DisplayName, Host.BuildId, Count, slots.Length);
}
