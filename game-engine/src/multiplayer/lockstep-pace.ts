// How a lockstep client keeps close to the gate. Its clock runs a little faster or slower than real time to keep a
// small margin before the gate, so a turn's commands take effect soon after it arrives and ticks still run on the
// clock's steady beat (units move smoothly). Ticks the gate held back are owed, and a large gap is run at once. Pure.

/** How a client keeps close to the gate: see `docs/superpowers/specs/2026-12-06-input-lag-design.md`. */
export interface LockstepPacing {
  /** Most ticks the gate held back that are still run once it opens; time beyond is dropped. */
  readonly owedTicks: number;
  /** Ticks over which the smallest margin before the gate is remembered. */
  readonly spareWindowTicks: number;
  /** The margin before the gate, in ticks, the clock aims to keep at its smallest: what absorbs late turns. */
  readonly targetMargin: number;
  /** How much the clock speeds up per tick of margin beyond the target (slows down per tick below it). */
  readonly rateGain: number;
  /** The slowest the clock runs, as a multiple of real time. */
  readonly minRate: number;
  /** The fastest the clock runs, as a multiple of real time. */
  readonly maxRate: number;
  /** Margin beyond which the excess is run at once rather than drawn down by a faster clock. */
  readonly slackTicks: number;
  /** Most ticks run at once beyond what the clock asks for, in one frame. */
  readonly catchUpTicks: number;
}

/** What the frame loop's clock did in a frame, besides the whole ticks it asks for. */
export interface LockstepClock {
  /** The fraction of a tick the clock has run but not turned into a tick yet, after this frame. */
  readonly fraction: number;
  /** Ticks the clock ran beyond real time this frame, from `timeScale` (negative when slowed down). */
  readonly extra: number;
}

/** A clock that only asks for whole ticks at real time: replays and tests. */
export const STILL_CLOCK: LockstepClock = Object.freeze({ fraction: 0, extra: 0 });

/** What a frame's tick count is worked out from. */
export interface LockstepPaceInput {
  /** Ticks the clock asks for this frame. */
  readonly wanted: number;
  /** Ticks the clock asked for in earlier frames that the gate held back. */
  readonly owed: number;
  /** Ticks left before the gate: `gateTick − world.tickCount`. */
  readonly toGate: number;
  /** Ticks to run beyond those, to catch up (see `lockstepCatchUp`). */
  readonly catchUp: number;
  /** Most ticks kept owed; the rest of the time held back is dropped. */
  readonly owedTicks: number;
}

/** The ticks to run this frame, the ticks owed afterwards, and how many of the ticks run were catch-up. */
export interface LockstepPace {
  readonly ticks: number;
  readonly owed: number;
  readonly extra: number;
}

/** Runs `wanted`, the owed ticks and `catchUp`, never past the gate; owes what the gate held back, at most `owedTicks`. */
export function lockstepTicks(input: LockstepPaceInput): LockstepPace {
  const { wanted, owed, toGate, catchUp, owedTicks } = input;
  const due = wanted + owed;
  const ticks = Math.max(0, Math.min(toGate, due + catchUp));
  return { ticks, owed: Math.min(owedTicks, Math.max(0, due - ticks)), extra: Math.max(0, ticks - due) };
}

/** Whole ticks to run at once when the smallest margin `spare` is beyond the slack: down to the target, bounded. */
export function lockstepCatchUp(spare: number | null, pacing: LockstepPacing): number {
  if (spare === null || spare <= pacing.slackTicks) return 0;
  return Math.min(pacing.catchUpTicks, Math.floor(spare - pacing.targetMargin));
}

/** How fast the clock runs for the smallest margin `spare` (null: none seen yet, real time). */
export function lockstepRate(spare: number | null, pacing: LockstepPacing): number {
  if (spare === null) return 1;
  const rate = 1 + pacing.rateGain * (spare - pacing.targetMargin);
  return Math.min(pacing.maxRate, Math.max(pacing.minRate, rate));
}
