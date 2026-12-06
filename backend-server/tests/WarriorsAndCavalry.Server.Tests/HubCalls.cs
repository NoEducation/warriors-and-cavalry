using System.Text.Json;
using Microsoft.AspNetCore.SignalR.Client;
using WarriorsAndCavalry.Contracts;
using WarriorsAndCavalry.Contracts.Realtime;

namespace WarriorsAndCavalry.Server.Tests;

/// <summary>Hub calls the way a client makes them: read the <see cref="HubResult"/>, then its value or its refusal.</summary>
public static class HubCalls
{
    /// <summary>Calls <paramref name="method"/> and gives back its value; a refusal throws <see cref="Refused"/>.</summary>
    public static async Task<T> Call<T>(this HubConnection connection, string method, params object[] args)
    {
        var result = await Answer(connection, method, args);
        return result.Value is JsonElement value
            ? value.Deserialize<T>(ContractJson.Options)!
            : throw new InvalidOperationException($"{method} answered without a value");
    }

    /// <summary>Calls <paramref name="method"/>; a refusal throws <see cref="Refused"/>.</summary>
    public static Task Call(this HubConnection connection, string method, params object[] args) =>
        Answer(connection, method, args);

    private static async Task<HubResult> Answer(HubConnection connection, string method, object[] args)
    {
        var result = (HubResult)(await connection.InvokeCoreAsync(method, typeof(HubResult), args, TestContext.Current.CancellationToken))!;
        return result.Ok ? result : throw new Refused(result.Error!);
    }
}

/// <summary>A hub call answered <c>{ ok: false, error: Code }</c>.</summary>
public sealed class Refused(string code) : Exception(code)
{
    public string Code { get; } = code;
}
