using System.Diagnostics.CodeAnalysis;

namespace WarriorsAndCavalry.Shared.Results;

/// <summary>
/// What a service, command or query gives back when it has no value: success, or the <see cref="OperationError"/>
/// saying why not. Immutable. Converts implicitly from an error, so a method returns <c>OperationErrors.NotHost</c> or
/// <c>OperationResult.Ok()</c> alike. <see cref="OperationResult{T}"/> adds a value.
/// </summary>
public class OperationResult
{
    private static readonly OperationResult Succeeded = new(null);

    /// <summary>Makes a result; derived results pass their error, or null for success.</summary>
    /// <param name="error">Why not, or null for success.</param>
    protected OperationResult(OperationError? error) => Error = error;

    /// <summary>Why not, or null on success.</summary>
    public OperationError? Error { get; }

    /// <summary>True when there is no <see cref="Error"/>.</summary>
    [MemberNotNullWhen(false, nameof(Error))]
    public bool Success => Error is null;

    /// <summary>
    /// The value of an <see cref="OperationResult{T}"/>, typed as object; null on a result without a value or a failed
    /// one. For code that does not know <c>T</c>, such as the hub filter putting results on the wire.
    /// </summary>
    public virtual object? BoxedValue => null;

    /// <summary>A successful result.</summary>
    /// <returns>The shared successful result.</returns>
    public static OperationResult Ok() => Succeeded;

    /// <summary>A failed result.</summary>
    /// <param name="error">Why not.</param>
    /// <returns>The result.</returns>
    public static OperationResult Fail(OperationError error) => new(error ?? throw new ArgumentNullException(nameof(error)));

    /// <summary>A failed result, from its error.</summary>
    /// <param name="error">Why not.</param>
    public static implicit operator OperationResult(OperationError error) => Fail(error);
}
