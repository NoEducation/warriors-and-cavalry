using WarriorsAndCavalry.Server.Matches;
using WarriorsAndCavalry.Server.Players;
using WarriorsAndCavalry.Server.Shared;

namespace WarriorsAndCavalry.Server.QuickMatch;

/// <summary>The players waiting for a quick match, behind one lock; pairs them two by two in arrival order.</summary>
internal sealed class QuickMatchQueue(IMatchService matches, ILogger<QuickMatchQueue> log) : IQuickMatchService
{
    private readonly Lock gate = new();
    private readonly List<Player> waiting = [];

    public async Task<Refusal?> Join(Player player)
    {
        Player[] pair;
        lock (gate)
        {
            if (matches.IsPlaying(player.Id) || waiting.Any(each => each.Id == player.Id)) return Refusal.AlreadyInMatch;
            waiting.Add(player);
            if (waiting.Count < 2) return null;
            pair = [waiting[0], waiting[1]];
            waiting.RemoveRange(0, 2);
        }
        var seed = (uint)Random.Shared.NextInt64(0, (long)uint.MaxValue + 1);
        log.LogInformation("Quick match pairs {First} and {Second}", pair[0].DisplayName, pair[1].DisplayName);
        await matches.Create(seed, pair);
        return null;
    }

    public void Leave(PlayerId player)
    {
        lock (gate) waiting.RemoveAll(each => each.Id == player);
    }
}
