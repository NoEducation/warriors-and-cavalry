// How far a shooter standing on a tile shoots in each direction: out until the ground there is beyond the reach its
// height above that ground gives it, by the simulation's own rule. Farther down a slope, shorter toward a rise.
import { reachFor } from '../sim/battlefield';
import { standHeight } from '../sim/stand-height';
import { UnitKind } from '../sim/unit-kind';
import type { World } from '../sim/world';

/** Outline settings; frozen, tune by editing the source. */
export const REACH_OUTLINE = Object.freeze({
  /** Distance between the points looked at along one direction, in tiles. */
  step: 0.25,
  /** Rounds of averaging each direction's radius with its neighbours', so the outline bends rather than jags. */
  smoothing: 3,
});

/**
 * Fills `radii` (one per direction, evenly round from +x toward +z) with how far, in tiles from the centre of tile
 * (tx, ty) of `world`, a soldier of `kind` at `level` standing there reaches before the first tile it cannot strike, smoothed. Call when
 * the shooter's tile changes.
 */
export function reachOutline(world: World, tx: number, ty: number, radii: Float32Array, kind: UnitKind = UnitKind.Archer, level = 0): void {
  const { width, height } = world.map;
  const own = standHeight(world, tx, ty);
  const segments = radii.length;
  for (let s = 0; s < segments; s++) {
    const angle = (s / segments) * Math.PI * 2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    let r = REACH_OUTLINE.step;
    for (;;) {
      const x = Math.floor(tx + 0.5 + cos * r);
      const y = Math.floor(ty + 0.5 + sin * r);
      if (x < 0 || y < 0 || x >= width || y >= height) break;
      const d = Math.max(Math.abs(x - tx), Math.abs(y - ty));
      if (d > reachFor(kind, own - standHeight(world, x, y), level)) break;
      r += REACH_OUTLINE.step;
    }
    radii[s] = r;
  }
  smooth(radii);
}

/** Averages each radius with its two neighbours, `REACH_OUTLINE.smoothing` times. */
function smooth(radii: Float32Array): void {
  const n = radii.length;
  const copy = new Float32Array(n);
  for (let round = 0; round < REACH_OUTLINE.smoothing; round++) {
    copy.set(radii);
    for (let i = 0; i < n; i++) radii[i] = (copy[(i + n - 1) % n] + 2 * copy[i] + copy[(i + 1) % n]) / 4;
  }
}
