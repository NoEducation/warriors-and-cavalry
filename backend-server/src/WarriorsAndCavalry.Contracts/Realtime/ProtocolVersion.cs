namespace WarriorsAndCavalry.Contracts.Realtime;

/// <summary>
/// The protocol version this server speaks (<c>docs/multiplayer-protocol.md</c>). Bumped on any incompatible change;
/// a client saying another version in <see cref="ClientHello"/> is refused.
/// </summary>
public static class ProtocolVersion
{
    /// <summary>The current protocol version.</summary>
    public const int Current = 3;
}
