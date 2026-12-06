// One frame of an online match's clock: the frame loop's runner run at the match's time scale, the ticks it asks for
// run by the match, and the fraction of a tick to draw the world at. Plain TypeScript: it runs every frame.
import type { LockstepMatch } from '../multiplayer/lockstep-match';
import type { LockstepPacing } from '../multiplayer/lockstep-pace';
import type { World } from '../sim/world';
import type { SimulationRunner } from './simulation-runner';

/** What one online frame needs. */
export interface LockstepFrameInput {
  readonly match: LockstepMatch;
  readonly runner: SimulationRunner;
  readonly world: World;
  readonly pacing: LockstepPacing;
  readonly ticksPerSecond: number;
}

/**
 * Turns `dtSeconds` of real time into ticks at the match's `timeScale`, at most `maxTicks`, and runs them through the
 * match, telling it what the clock did. Returns the ticks run. Call once per frame or background step.
 */
export function advanceLockstep(input: LockstepFrameInput, dtSeconds: number, maxTicks: number): number {
  const { match, runner, world, pacing, ticksPerSecond } = input;
  const scale = match.timeScale;
  const wanted = runner.ticksFor(dtSeconds * scale, maxTicks);
  const extra = Math.max(0, dtSeconds) * ticksPerSecond * (scale - 1);
  return match.run(world, wanted, pacing, { fraction: runner.tickFraction, extra });
}

/**
 * The fraction of a tick to draw `match`'s world at: the runner's, or a whole tick while ticks wait for a turn, so
 * units stand at their latest positions instead of stepping back to the previous ones.
 */
export function lockstepDrawFraction(match: LockstepMatch, runner: SimulationRunner): number {
  return match.owesTicks ? 1 : runner.tickFraction;
}
