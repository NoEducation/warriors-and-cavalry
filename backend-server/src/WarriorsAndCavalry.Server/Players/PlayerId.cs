namespace WarriorsAndCavalry.Server.Players;

/// <summary>
/// The id of a player: one per connection that said <c>Hello</c> (a player is a connection in this version).
/// Features speak in player ids, never in connection ids.
/// </summary>
/// <param name="Value">The id's value, sent to the client in <c>HelloResult</c>.</param>
public readonly record struct PlayerId(Guid Value)
{
    /// <summary>A new, unique player id.</summary>
    /// <returns>The id.</returns>
    public static PlayerId New() => new(Guid.NewGuid());

    /// <summary>The id's value as text, for logs.</summary>
    /// <returns>The text.</returns>
    public override string ToString() => Value.ToString();
}
