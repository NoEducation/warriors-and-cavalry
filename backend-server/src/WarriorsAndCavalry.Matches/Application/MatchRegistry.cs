using System.Collections.Concurrent;
using WarriorsAndCavalry.Matches.Domain;
using WarriorsAndCavalry.Shared.Players;

namespace WarriorsAndCavalry.Matches.Application;

/// <summary>Every match the server holds, by id, and the match each player is in. Thread-safe.</summary>
internal sealed class MatchRegistry
{
    private readonly ConcurrentDictionary<Guid, Match> matches = new();
    private readonly ConcurrentDictionary<PlayerId, Match> byPlayer = new();

    /// <summary>Every match held now.</summary>
    public IReadOnlyCollection<Match> All => [.. matches.Values];

    /// <summary>Holds <paramref name="match"/> and remembers it as the match of each of its players.</summary>
    public void Add(Match match)
    {
        matches[match.Id] = match;
        foreach (var player in match.PlayerIds) byPlayer[player] = match;
    }

    /// <summary>The match <paramref name="matchId"/> when <paramref name="player"/> plays in it, else null.</summary>
    public Match? Find(PlayerId player, Guid matchId) =>
        byPlayer.TryGetValue(player, out var match) && match.Id == matchId ? match : null;

    /// <summary>The match <paramref name="player"/> plays in, or null.</summary>
    public Match? FindByPlayer(PlayerId player) => byPlayer.GetValueOrDefault(player);

    /// <summary>Forgets that <paramref name="player"/> plays in <paramref name="match"/>, which goes on without them.</summary>
    public void Forget(PlayerId player, Match match) => byPlayer.TryRemove(new KeyValuePair<PlayerId, Match>(player, match));

    /// <summary>Forgets <paramref name="match"/> and its players' membership.</summary>
    public void Remove(Match match)
    {
        matches.TryRemove(match.Id, out _);
        foreach (var player in match.PlayerIds) byPlayer.TryRemove(new KeyValuePair<PlayerId, Match>(player, match));
    }
}
