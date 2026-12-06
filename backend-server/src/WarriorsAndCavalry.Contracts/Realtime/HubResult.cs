using System.Text.Json.Serialization;

namespace WarriorsAndCavalry.Contracts.Realtime;

/// <summary>
/// What every hub method answers (<c>docs/multiplayer-protocol.md</c>, <i>Refusals</i>): success with the method's
/// value, or a refusal with its code. The server's hub filter builds it; clients decode it before the value.
/// </summary>
/// <param name="Ok">True on success.</param>
/// <param name="Value">The method's value on success; left out when the method gives none.</param>
/// <param name="Error">The refusal's code when <paramref name="Ok"/> is false; left out on success.</param>
public sealed record HubResult(
    bool Ok,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] object? Value,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Error)
{
    /// <summary>A success carrying <paramref name="value"/>, or nothing when it is null.</summary>
    /// <param name="value">The method's value.</param>
    /// <returns>The result.</returns>
    public static HubResult Success(object? value) => new(true, value, null);

    /// <summary>A refusal with <paramref name="code"/>.</summary>
    /// <param name="code">One of the protocol's error codes.</param>
    /// <returns>The result.</returns>
    public static HubResult Refused(string code) => new(false, null, code);
}
