// A thick, sagging thatch roof: ragged courses of straw over a dipping ridge, with a roped ridge roll.
import { blockFacets, type Facet, facetGeometry, jitter, type Vec3 } from './rough-geometry';
import { addHewnBeam } from './rough-timber';
import { shadeVariant } from './shade-variant';
import type { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** Thatch tuning in world units; `sag` and `rag` are how far the ridge dips and the lower edges wander. */
const THATCH = { segment: 0.13, courses: 4, thickness: 0.09, lift: 0.045, sag: 0.09, rag: 0.035, clear: 0.05, shadeSwing: 0.16 } as const;

/** The height of a thatch ridge above the wall top at share `t` (0..1) of its length. */
export function thatchRidge(rise: number, t: number): number {
  return rise - THATCH.sag * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
}

/**
 * Adds a thatch gable roof over `wall`, ridge along x, rising by `rise` over the wall top and reaching `overhang` past
 * the walls. The eaves hang below the wall top, and the gable ends are closed with daub.
 */
export function addSaggingThatch(shape: ShapeBuilder, wall: BoxSpec, rise: number, overhang: number, salt: number): void {
  const half = (wall.z1 - wall.z0) / 2;
  const zc = (wall.z0 + wall.z1) / 2;
  const [x0, x1] = [wall.x0 - overhang, wall.x1 + overhang];
  const segments = Math.ceil((x1 - x0) / THATCH.segment);
  const x = (i: number): number => x0 + ((x1 - x0) * i) / segments;
  /** The roof surface at step `i` along and share `v` up from the eaves (0) to the ridge (1), on side `sign`. */
  const at = (i: number, v: number, sign: number, lift: number, wander = 0): Vec3 => {
    const ridge = thatchRidge(rise, i / segments);
    const eaves = THATCH.clear - (overhang * (rise - THATCH.sag)) / half;
    const w = Math.max(0, v + wander);
    return [x(i), wall.y1 + eaves + (ridge - eaves) * w + lift, zc + sign * (half + overhang) * (1 - w)];
  };
  const inside: Vec3 = [(x0 + x1) / 2, wall.y1 - 0.5, zc];
  for (const sign of [-1, 1]) {
    // Each course runs up under the next, so its ragged edge never shows a gap.
    for (let course = 0; course < THATCH.courses; course++) {
      const [low, high] = [course / THATCH.courses, Math.min(1, (course + 1) / THATCH.courses + 2 * THATCH.rag)];
      const wander = (i: number): number => jitter(salt + course * 7 + sign, i, THATCH.rag) + (course === 0 ? THATCH.rag : 0);
      for (let i = 0; i < segments; i++) {
        const [a, b] = [at(i, low, sign, THATCH.lift, wander(i)), at(i + 1, low, sign, THATCH.lift, wander(i + 1))];
        const drop = course === 0 ? THATCH.thickness : THATCH.lift;
        const facets: Facet[] = [
          { corners: [a, b, at(i + 1, high, sign, 0.01), at(i, high, sign, 0.01)], behind: inside },
          { corners: [a, b, [b[0], b[1] - drop, b[2] - sign * 0.02], [a[0], a[1] - drop, a[2] - sign * 0.02]], behind: [a[0], a[1], zc] },
        ];
        const base = course === 0 ? SHAPE_COLORS.rottenThatch : SHAPE_COLORS.oldThatch;
        shape.add(facetGeometry(facets), shadeVariant(base, salt + course, i * 2 + (sign + 1), THATCH.shadeSwing), SHAPE_COLORS.oldThatch);
      }
    }
  }
  addGables(shape, wall, rise, x0, x1, at, segments);
  addRidge(shape, zc, wall.y1, rise, x0, x1, salt);
}

type RoofPoint = (i: number, v: number, sign: number, lift: number, wander?: number) => Vec3;

/** The daub gables in line with the end walls, and the cut ends of the thatch past them. */
function addGables(shape: ShapeBuilder, wall: BoxSpec, rise: number, x0: number, x1: number, at: RoofPoint, segments: number): void {
  const zc = (wall.z0 + wall.z1) / 2;
  const inside: Vec3 = [(x0 + x1) / 2, wall.y1, zc];
  for (const x of [wall.x0, wall.x1]) {
    const top = wall.y1 + thatchRidge(rise, (x - x0) / (x1 - x0));
    shape.add(facetGeometry([{ corners: [[x, wall.y1, wall.z0], [x, wall.y1, wall.z1], [x, top, zc]], behind: inside }]), SHAPE_COLORS.daub);
  }
  for (const i of [0, segments]) {
    for (const sign of [-1, 1]) {
      const [eaves, ridge] = [at(i, 0.05, sign, 0), at(i, 1, sign, 0)];
      const under = (p: Vec3): Vec3 => [p[0], p[1] - THATCH.thickness, p[2]];
      const end = [eaves, ridge, under(ridge), under(eaves)];
      const depth = i === 0 ? 0.1 : -0.1;
      const inner = end.map(([px, py, pz]): Vec3 => [px + depth, py, pz]);
      shape.add(facetGeometry(blockFacets(end, inner)), SHAPE_COLORS.rottenThatch, SHAPE_COLORS.oldThatch);
    }
  }
}

/** The ridge roll: bundles of straw along the dip, pinned by crossed sticks. */
function addRidge(shape: ShapeBuilder, zc: number, base: number, rise: number, x0: number, x1: number, salt: number): void {
  const pieces = Math.max(3, Math.round((x1 - x0) / 0.32));
  const at = (i: number): Vec3 => [x0 + ((x1 - x0) * i) / pieces, base + thatchRidge(rise, i / pieces) + 0.03, zc];
  for (let i = 0; i < pieces; i++) {
    const [a, b] = [at(i), at(i + 1)];
    addHewnBeam(shape, a, b, 0.13, salt + 40 + i, SHAPE_COLORS.ridgeStraw, SHAPE_COLORS.oldThatch);
    if (i === 0) continue;
    for (const lean of [-1, 1]) {
      addHewnBeam(shape, [a[0] - lean * 0.07, a[1] - 0.13, zc + 0.17], [a[0] + lean * 0.02, a[1] + 0.09, zc - 0.03], 0.02, salt + 70 + i * 2 + lean);
    }
  }
}
