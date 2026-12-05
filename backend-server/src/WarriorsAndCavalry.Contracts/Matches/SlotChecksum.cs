namespace WarriorsAndCavalry.Contracts.Matches;

/// <summary>The checksum one slot reported for a tick.</summary>
/// <param name="Slot">The reporting player's slot.</param>
/// <param name="Checksum">What they reported.</param>
public sealed record SlotChecksum(int Slot, uint Checksum);
