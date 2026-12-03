using System.Text.Json;

namespace WarriorsAndCavalry.Contracts;

/// <summary>
/// The JSON settings contract records travel with: camelCase names, the same as SignalR's JSON hub protocol.
/// </summary>
public static class ContractJson
{
    /// <summary>
    /// Serializer options matching the wire format. Use them wherever a contract record is serialised outside SignalR,
    /// for example in tests or tools.
    /// </summary>
    public static JsonSerializerOptions Options { get; } = new(JsonSerializerDefaults.Web);
}
