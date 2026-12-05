// How many ticks a lockstep client runs in one frame: what real time asks for, never past the gate, and a bounded
// catch-up when it has fallen far behind the gate. Pure.

/** What a frame's tick count is worked out from. */
export interface LockstepPaceInput {
  /** Ticks real time asks for this frame (from the simulation runner). */
  readonly wanted: number;
  /** Ticks left before the gate: `gateTick − world.tickCount`. */
  readonly toGate: number;
  /** Ticks a client running at real time may normally sit behind the gate: `(D + 1) × T`. */
  readonly steadyBehind: number;
  /** Ticks beyond `steadyBehind` tolerated before catching up. */
  readonly slackTicks: number;
  /** Most extra ticks run in one frame to catch up. */
  readonly catchUpTicks: number;
}

/**
 * The ticks to run this frame: `wanted`, capped at the gate; when that still leaves the client more than
 * `steadyBehind + slackTicks` behind the gate, up to `catchUpTicks` more, never bringing it closer than
 * `steadyBehind`. Never negative.
 */
export function lockstepTicks(input: LockstepPaceInput): number {
  const { wanted, toGate, steadyBehind, slackTicks, catchUpTicks } = input;
  let ticks = Math.max(0, Math.min(wanted, toGate));
  const behind = toGate - ticks;
  if (behind > steadyBehind + slackTicks) ticks += Math.min(catchUpTicks, behind - steadyBehind);
  return ticks;
}
