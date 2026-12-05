// The numbers a lockstep match runs by: ticks per turn, the input delay and how often checksums are compared.

/** How a lockstep match is paced; the server sends them when a match starts. */
export interface LockstepSettings {
  /** Simulation ticks per turn (T). */
  readonly ticksPerTurn: number;
  /** Turns between a turn closing and its commands taking effect (D). */
  readonly inputDelayTurns: number;
  /** Turns between checksum reports. */
  readonly checksumEveryTurns: number;
}

/** The protocol's defaults: 200 ms turns at 10 ticks/s, commands taking effect two turns later, a checksum every 2 s. */
export const LOCKSTEP_DEFAULTS: LockstepSettings = Object.freeze({
  ticksPerTurn: 2,
  inputDelayTurns: 2,
  checksumEveryTurns: 10,
});
