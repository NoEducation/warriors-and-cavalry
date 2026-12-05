namespace WarriorsAndCavalry.Server.Shared;

/// <summary>
/// What a feature call gives back: a value, or the <see cref="Refusal"/> saying why not. Converts implicitly from
/// either, so a method returns <c>view</c> or <c>Refusal.LobbyFull</c> alike.
/// </summary>
/// <typeparam name="T">The value's type.</typeparam>
public readonly record struct Result<T>
    where T : notnull
{
    private Result(T? value, Refusal? refusal)
    {
        Value = value;
        Refusal = refusal;
    }

    /// <summary>The value; default when refused.</summary>
    public T? Value { get; }

    /// <summary>Why not, or null when there is a value.</summary>
    public Refusal? Refusal { get; }

    /// <summary>A result holding <paramref name="value"/>.</summary>
    /// <param name="value">The value.</param>
    public static implicit operator Result<T>(T value) => new(value, null);

    /// <summary>A refused result.</summary>
    /// <param name="refusal">Why not.</param>
    public static implicit operator Result<T>(Refusal refusal) => new(default, refusal);
}
