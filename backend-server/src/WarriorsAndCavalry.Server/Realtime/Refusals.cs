using Microsoft.AspNetCore.SignalR;
using WarriorsAndCavalry.Server.Shared;

namespace WarriorsAndCavalry.Server.Realtime;

/// <summary>Turns a feature's <see cref="Refusal"/> into a <see cref="HubException"/>, whose message reaches the client.</summary>
internal static class Refusals
{
    /// <summary>Throws the refusal's code as a <see cref="HubException"/>; nothing for null.</summary>
    public static void Check(Refusal? refusal)
    {
        if (refusal is not null) throw new HubException(refusal.Code);
    }

    /// <summary>Awaits <paramref name="call"/>, then <see cref="Check(Refusal?)"/>.</summary>
    public static async Task Check(Task<Refusal?> call) => Check(await call);

    /// <summary>Awaits <paramref name="call"/>: its value, or its refusal thrown as a <see cref="HubException"/>.</summary>
    public static async Task<T> Unwrap<T>(Task<Result<T>> call)
        where T : notnull
    {
        var result = await call;
        Check(result.Refusal);
        return result.Value!;
    }
}
