// How many ticks a lockstep client runs in one frame: what real time asks for plus what the gate held back before,
// never past the gate, and a little more while it has buffer it does not need, so it runs close to the gate. Pure.

/** How a client keeps close to the gate: see `docs/superpowers/specs/2026-12-06-input-lag-design.md`. */
export interface LockstepPacing {
  /** Most ticks the gate held back that are still run once it opens; time beyond is dropped. */
  readonly owedTicks: number;
  /** Ticks over which the smallest distance left to the gate is remembered (spare: buffer never needed). */
  readonly spareWindowTicks: number;
  /** How much faster than real time the client runs while it has spare, e.g. 0.2 for 20 %. */
  readonly drainRate: number;
  /** Spare beyond which it is all run at once rather than drained. */
  readonly slackTicks: number;
  /** Most ticks run beyond real time and the owed ticks in one frame. */
  readonly catchUpTicks: number;
}

/** What a frame's tick count is worked out from. */
export interface LockstepPaceInput {
  /** Ticks real time asks for this frame (from the simulation runner). */
  readonly wanted: number;
  /** Ticks real time asked for in earlier frames that the gate held back. */
  readonly owed: number;
  /** Ticks left before the gate: `gateTick − world.tickCount`. */
  readonly toGate: number;
  /** Buffer the turns did not need lately (see `SpareWindow`). */
  readonly spare: number;
  /** Ticks beyond real time the drain allows this frame. */
  readonly drain: number;
  /** Most ticks kept owed; the rest of the time held back is dropped. */
  readonly owedTicks: number;
  /** Spare beyond which it is all run at once (bounded by `catchUpTicks`) rather than drained. */
  readonly slackTicks: number;
  /** Most ticks run beyond real time and the owed ticks in one frame. */
  readonly catchUpTicks: number;
}

/** The ticks to run this frame, the ticks owed afterwards, and how many of the ticks run were beyond real time. */
export interface LockstepPace {
  readonly ticks: number;
  readonly owed: number;
  readonly extra: number;
}

/**
 * Runs `wanted` and the owed ticks, plus up to `drain` ticks of spare (all the spare when beyond `slackTicks`, at
 * most `catchUpTicks`), never past the gate; owes what the gate held back, at most `owedTicks`. Never negative.
 */
export function lockstepTicks(input: LockstepPaceInput): LockstepPace {
  const { wanted, owed, toGate, spare, drain, owedTicks, slackTicks, catchUpTicks } = input;
  const due = wanted + owed;
  const beyond = Math.min(catchUpTicks, spare > slackTicks ? spare : Math.min(drain, spare));
  const ticks = Math.max(0, Math.min(toGate, due + beyond));
  return {
    ticks,
    owed: Math.min(owedTicks, Math.max(0, due - ticks)),
    extra: Math.max(0, ticks - due),
  };
}
