// How the moving parts of siege engines move: the catapult's arm and stone, the ram's log, and the bars the crew holds.
// The model and the crew both read this, so hands stay on what they work. Engine space: facing +z, the ground at y = 0.
import { ease, mix } from './arm-reach';

/** A point in engine space. */
export interface EnginePoint {
  x: number;
  y: number;
  z: number;
}

/** Where the parts are, in tiles, and when each move of loading ends, as shares of the time between two shots. Frozen. */
export const SIEGE_MOTION_CONFIG = Object.freeze({
  /** The catapult's arm turns about its pivot; the cup is `armLength` along it. Angles from upright, back is negative. */
  pivotY: 0.63, armLength: 0.66, armUp: 0.2, armDown: -1.25,
  /** Winding the arm down, bending for the next stone, and laying it in the cup. */
  windFrom: 0.12, windTo: 0.55, stoneTaken: 0.7, stoneLaid: 0.88,
  /** Turns of the windlass for one winding. */
  windTurns: 3, crankRadius: 0.06,
  /** Where the next stone lies: beside the first of the crew. */
  stoneX: 0.5, stoneY: 0.13, stoneZ: -0.5,
  stoneLift: 0.3,
  /** The ram's log: its height, how far it strikes, how far it is drawn back, and the ticks of a swing. */
  logY: 0.44, strike: 0.24, drawBack: 0.12, swingTicks: 2.5, settleTicks: 4,
  wheelRadius: 0.16,
});

/** The bars the crew pushes and works at, one per pair: the first two people's, then the next two's. */
export const CREW_BARS = Object.freeze({
  catapult: Object.freeze([Object.freeze({ x: 0.33, y: 0.46, z: -0.56 }), Object.freeze({ x: 0.55, y: 0.44, z: 0.06 })]),
  ram: Object.freeze([Object.freeze({ x: 0.54, y: 0.44, z: -0.6 }), Object.freeze({ x: 0.54, y: 0.44, z: -0.02 })]),
});

/** How far through loading a catapult is, 0 to 1, `age` ticks after a shot that lets it shoot again after `reloadTicks`. */
export function loadingShare(age: number, reloadTicks: number): number {
  return Math.min(1, age / reloadTicks);
}

/** The arm's angle at `share` of loading. */
export function armAngle(share: number): number {
  const c = SIEGE_MOTION_CONFIG;
  return mix(c.armUp, c.armDown, ease(share, c.windFrom, c.windTo));
}

/** How far the windlass has turned at `share` of loading, in radians. */
export function windlassTurn(share: number): number {
  const c = SIEGE_MOTION_CONFIG;
  return 2 * Math.PI * c.windTurns * ease(share, c.windFrom, c.windTo);
}

/** Writes the middle of the cup, with the arm at `angle`, into `out`. */
export function cupAt(angle: number, out: EnginePoint): EnginePoint {
  const c = SIEGE_MOTION_CONFIG;
  out.x = 0;
  out.y = c.pivotY + c.armLength * Math.cos(angle);
  out.z = c.armLength * Math.sin(angle);
  return out;
}

/** Writes where the next stone is at `share` of loading into `out`: on the ground, in the loader's hands, or in the cup. */
export function stoneAt(share: number, out: EnginePoint): EnginePoint {
  const c = SIEGE_MOTION_CONFIG;
  const t = ease(share, c.stoneTaken, c.stoneLaid);
  cupAt(c.armDown, out);
  out.x = mix(c.stoneX, out.x, t);
  out.y = mix(c.stoneY, out.y + 0.1, t) + 2 * c.stoneLift * t * (1 - t);
  out.z = mix(c.stoneZ, out.z, t);
  return out;
}

/** True while there is a stone to draw: not between the shot and the time the crew turns to the next one. */
export function stoneShown(share: number): boolean {
  return share >= SIEGE_MOTION_CONFIG.windTo;
}

/**
 * How far the ram's log is swung forward, `age` ticks after a blow. While `working` it is drawn back and swung in time
 * for the next blow after `reloadTicks`; else it settles.
 */
export function logOffset(age: number, reloadTicks: number, working: boolean): number {
  const c = SIEGE_MOTION_CONFIG;
  if (!working || age >= reloadTicks) return c.strike * Math.max(0, 1 - age / c.settleTicks);
  const back = mix(c.strike, -c.drawBack, ease(age, 0, reloadTicks - c.swingTicks));
  return mix(back, c.strike, ease(age, reloadTicks - c.swingTicks, reloadTicks));
}
