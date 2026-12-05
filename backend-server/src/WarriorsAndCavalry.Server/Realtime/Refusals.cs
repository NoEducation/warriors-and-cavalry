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
}
