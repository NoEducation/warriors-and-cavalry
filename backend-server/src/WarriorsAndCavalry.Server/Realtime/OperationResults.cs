using Microsoft.AspNetCore.SignalR;
using WarriorsAndCavalry.Shared.Results;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>Turns a failed <see cref="OperationResult"/> into a <see cref="HubException"/>, whose message reaches the client.</summary>
internal static class OperationResults
{
    /// <summary>Throws the error's code as a <see cref="HubException"/>; nothing for null.</summary>
    public static void Check(OperationError? error)
    {
        if (error is not null) throw new HubException(error.Code);
    }

    /// <summary>Throws the result's error as a <see cref="HubException"/>; nothing on success.</summary>
    public static void Check(OperationResult result) => Check(result.Error);

    /// <summary>Awaits <paramref name="call"/>, then <see cref="Check(OperationResult)"/>.</summary>
    public static async Task Check(Task<OperationResult> call) => Check(await call);

    /// <summary>Awaits <paramref name="call"/>: its value, or its error thrown as a <see cref="HubException"/>.</summary>
    public static async Task<T> Unwrap<T>(Task<OperationResult<T>> call)
        where T : notnull
    {
        var result = await call;
        Check(result.Error);
        return result.Value!;
    }
}
