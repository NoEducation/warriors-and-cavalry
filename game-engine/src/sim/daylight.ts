// How dark it is at a tick: the day and night cycle, read from the game clock alone.
import { GAME_TIME_CONFIG } from './game-time';

/** The hours the light changes at; frozen, tune by editing the source. */
export const DAYLIGHT_CONFIG = Object.freeze({
  /** It starts to get light at `dawnFrom`, and is full day from `dawnTo`. */
  dawnFrom: 4,
  dawnTo: 6,
  /** It starts to get dark at `duskFrom`, and is full night from `duskTo`. */
  duskFrom: 19,
  duskTo: 21,
});

/** The hour of the day at `tick`, with its fraction: 0 up to 24. `tick` may be fractional. */
export function hourAt(tick: number): number {
  const { ticksPerDay, startHour } = GAME_TIME_CONFIG;
  const hours = startHour + (tick * 24) / ticksPerDay;
  return hours - 24 * Math.floor(hours / 24);
}

/** A tick at which the clock shows `hour` (0 up to 24, may be fractional); negative before the hour a game starts at. */
export function tickAtHour(hour: number): number {
  const { ticksPerDay, startHour } = GAME_TIME_CONFIG;
  return ((hour - startHour) * ticksPerDay) / 24;
}

/** How dark it is at `tick`: 0 by day, 1 at night, and smoothly in between at dusk and dawn. */
export function darknessAt(tick: number): number {
  const c = DAYLIGHT_CONFIG;
  const hour = hourAt(tick);
  if (hour < c.dawnTo) return 1 - smooth((hour - c.dawnFrom) / (c.dawnTo - c.dawnFrom));
  return smooth((hour - c.duskFrom) / (c.duskTo - c.duskFrom));
}

function smooth(share: number): number {
  const t = Math.min(1, Math.max(0, share));
  return t * t * (3 - 2 * t);
}
