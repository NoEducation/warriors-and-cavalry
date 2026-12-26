// The colour of the light through the day: what the drawn picture is multiplied by, from the hour alone.
import { darknessAt, hourAt } from '../../sim/daylight';

/** The light at `hour`, as a share of the day's red, green and blue. */
interface LightKey {
  readonly hour: number;
  readonly light: readonly [number, number, number];
}

const DAY = [1, 1, 1] as const;
const MOON = [0.33, 0.43, 0.68] as const;

/** Frozen; tune by editing the source. */
export const NIGHT_LOOK_CONFIG = Object.freeze({
  /** The light's turns, in the order of the hours; between two it changes evenly. */
  keys: Object.freeze<LightKey[]>([
    { hour: 0, light: MOON },
    { hour: 4, light: MOON },
    { hour: 5, light: [0.66, 0.58, 0.72] },
    { hour: 5.5, light: [0.98, 0.78, 0.72] },
    { hour: 6, light: DAY },
    { hour: 19, light: DAY },
    { hour: 19.8, light: [1.06, 0.76, 0.56] },
    { hour: 20.4, light: [0.7, 0.54, 0.62] },
    { hour: 21, light: MOON },
    { hour: 24, light: MOON },
  ]),
});

/** How the scene is lit at one moment. */
export interface NightLook {
  readonly light: readonly [number, number, number];
  /** 0 by day, 1 at night (see `darknessAt`). */
  readonly darkness: number;
}

/** The look at `tick` (may be fractional). */
export function nightLookAt(tick: number): NightLook {
  const { keys } = NIGHT_LOOK_CONFIG;
  const hour = hourAt(tick);
  const next = Math.max(1, keys.findIndex((key) => key.hour > hour));
  const [a, b] = [keys[next - 1], keys[next]];
  const t = (hour - a.hour) / (b.hour - a.hour);
  const mix = (i: 0 | 1 | 2): number => a.light[i] + (b.light[i] - a.light[i]) * t;
  return { light: [mix(0), mix(1), mix(2)], darkness: darknessAt(tick) };
}
