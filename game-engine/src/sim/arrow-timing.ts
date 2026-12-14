// Presentation timing shared by animation and sound. Damage still lands on the strike tick.
import type { StrikeAim } from './unit-view';

export const ARROW_TIMING = Object.freeze({
  releaseTicks: 2,
  minTicks: 3,
  maxTicks: 7,
  ticksPerTile: 0.55,
});

/** Whole ticks from release to impact, short enough for the next shot and long enough to see at close range. */
export function arrowFlightTicks(aim: StrikeAim): number {
  const c = ARROW_TIMING;
  const dx = aim.tx - aim.fromTx;
  const dy = aim.ty - aim.fromTy;
  const duration = Math.floor(Math.sqrt(dx * dx + dy * dy) * c.ticksPerTile + 0.5);
  return Math.min(c.maxTicks, Math.max(c.minTicks, duration));
}
