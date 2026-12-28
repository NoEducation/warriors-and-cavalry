// How one building of a fallen castle burns, second by second: it catches, stands in flames, comes down, and its ruin
// burns out, smokes and is gone. Pure; seconds are game time, so the fire waits while the game is paused.
import { hash2 } from '../../sim/rng';

/** Frozen; tune by editing the source. Seconds, unless said otherwise. */
export const FALL_CONFIG = Object.freeze({
  /** The fire runs outwards from the Keep: seconds per tile, at most `spreadMost`, and up to `spreadChance` by luck. */
  spreadPerTile: 0.16,
  spreadMost: 4.5,
  spreadChance: 0.7,
  /** From catching to flames at their full height. */
  growth: 1.2,
  /** A building stands in flames this long, and up to `standChance` longer; the Keep, already beaten down, not as long. */
  stand: 2.6,
  standChance: 1.8,
  keepStand: 1,
  /** How long it takes to come down, and how far it leans on the way, in radians. */
  collapse: 1.7,
  lean: 0.2,
  /** From catching: the flames start to die down, and are out; the smoke is gone; the ruin starts to sink, and is gone. */
  flamesFade: 20,
  flamesOut: 34,
  smokeOut: 44,
  ruinSinks: 46,
  gone: 54,
});

/** When a building burns, in seconds of game time. */
export interface BurnTimes {
  /** It catches fire. */
  readonly from: number;
  /** It starts to come down. */
  readonly falls: number;
}

/** When building `id`, `distance` tiles from a Keep that fell at `fallen`, burns. The Keep itself is at 0. */
export function burnTimes(id: number, distance: number, fallen: number): BurnTimes {
  const c = FALL_CONFIG;
  if (distance === 0) return { from: fallen, falls: fallen + c.keepStand };
  const from = fallen + Math.min(c.spreadMost, distance * c.spreadPerTile) + hash2(0x51f3, id, 0) * c.spreadChance;
  return { from, falls: from + c.stand + hash2(0x51f3, id, 1) * c.standChance };
}

/** How far a building has come down at `seconds`: 0 standing, 1 on the ground. It starts slowly and drops. */
export function collapsed(times: BurnTimes, seconds: number): number {
  const t = Math.min(1, Math.max(0, (seconds - times.falls) / FALL_CONFIG.collapse));
  return t * t;
}

/** How strongly it burns at `seconds`: 0 not yet or no more, 1 in full flames. */
export function burning(times: BurnTimes, seconds: number): number {
  const c = FALL_CONFIG;
  const age = seconds - times.from;
  if (age <= 0 || age >= c.flamesOut) return 0;
  return Math.min(1, age / c.growth, (c.flamesOut - age) / (c.flamesOut - c.flamesFade));
}

/** How far its ruin has risen out of the falling building (up to 1) or sunk again at `seconds`; 0 when there is none. */
export function ruinHeight(times: BurnTimes, seconds: number): number {
  const c = FALL_CONFIG;
  const age = seconds - times.from;
  return Math.max(0, Math.min(collapsed(times, seconds), (c.gone - age) / (c.gone - c.ruinSinks)));
}
