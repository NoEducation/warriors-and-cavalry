namespace WarriorsAndCavalry.Shared.Results;

/// <summary>
/// An <see cref="OperationResult"/> with a value on success. Converts implicitly from either the value or an error, so
/// a method returns <c>view</c> or <c>OperationErrors.LobbyFull</c> alike.
/// </summary>
/// <typeparam name="T">The value's type.</typeparam>
public sealed class OperationResult<T> : OperationResult
    where T : notnull
{
    private OperationResult(T? value, OperationError? error)
        : base(error) => Value = value;

    /// <summary>The value on success; default when failed.</summary>
    public T? Value { get; }

    /// <inheritdoc/>
    public override object? BoxedValue => Value;

    /// <summary>A successful result holding <paramref name="value"/>.</summary>
    /// <param name="value">The value; never null.</param>
    /// <returns>The result.</returns>
    public static OperationResult<T> Ok(T value) => new(value ?? throw new ArgumentNullException(nameof(value)), null);

    /// <summary>A failed result.</summary>
    /// <param name="error">Why not.</param>
    /// <returns>The result.</returns>
    public static new OperationResult<T> Fail(OperationError error) =>
        new(default, error ?? throw new ArgumentNullException(nameof(error)));

    /// <summary>A successful result, from its value.</summary>
    /// <param name="value">The value.</param>
    public static implicit operator OperationResult<T>(T value) => Ok(value);

    /// <summary>A failed result, from its error.</summary>
    /// <param name="error">Why not.</param>
    public static implicit operator OperationResult<T>(OperationError error) => Fail(error);
}
