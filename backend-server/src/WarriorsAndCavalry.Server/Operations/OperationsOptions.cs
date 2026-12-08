using System.ComponentModel.DataAnnotations;

namespace WarriorsAndCavalry.Server.Operations;

/// <summary>
/// Where the operations endpoints answer: the <c>Operations</c> section. The port is never published and nginx does not
/// proxy it, so only containers on the stack's internal network reach it.
/// </summary>
public sealed class OperationsOptions
{
    /// <summary>The configuration section the options are read from.</summary>
    public const string Section = "Operations";

    /// <summary>The local port the <c>/ops</c> endpoints answer on; on any other port they are not found (404).</summary>
    [Range(0, 65535)]
    public int Port { get; set; } = 8081;
}
