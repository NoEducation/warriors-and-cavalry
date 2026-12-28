// Round masonry: separate, uneven stones laid in rings about an upright axis, for walls and battlements that curve.
import { hash2 } from '../../sim/rng';
import { type Facet, facetGeometry, jitter, type Vec3 } from './rough-geometry';
import { shadeVariant } from './shade-variant';
import type { ShapeBuilder } from './shape-builder';
import { SHAPE_COLORS } from './shape-parts';

/** The upright axis everything round is laid about, in model units. */
export interface RoundAxis {
  readonly x: number;
  readonly z: number;
}

/** A block of a ring: from angle `from` to `to` (0 is south, a quarter turn east), `y0` to `y1`, its radii at its foot and its top. */
export interface ArcBlock {
  readonly from: number;
  readonly to: number;
  readonly y0: number;
  readonly y1: number;
  readonly inner: readonly [foot: number, top: number];
  readonly outer: readonly [foot: number, top: number];
}

/** A closed ring of blocks; `backed` when their inner side can be seen. */
export interface Ring extends Omit<ArcBlock, 'from' | 'to'> {
  readonly backed?: boolean;
}

/** An opening in a round wall: no stones are laid within `half` a turn's angle of `angle`. */
export interface RoundHole {
  readonly angle: number;
  readonly half: number;
  readonly bottom: number;
  readonly top: number;
}

/** How a round wall is laid. */
export interface RoundMasonryOptions {
  readonly salt: number;
  readonly radius: number;
  readonly height: number;
  readonly courseHeight: number;
  /** Stones to a course. */
  readonly stones: number;
  /** The furthest a stone stands out of the wall. */
  readonly proud: number;
  /** A sloped base: `spread` out at the foot, easing to nothing at `height`. */
  readonly batter: { readonly height: number; readonly spread: number };
  readonly holes: readonly RoundHole[];
}

const TURN = 2 * Math.PI;
/** Half a mortar joint, how much stones differ in shade, and the segments of the mortar behind them. */
const LAY = { joint: 0.007, shadeSwing: 0.2, mortarSegments: 24 } as const;

/** The point `radius` from `axis` toward `angle` at height `y`. */
export function roundPoint(axis: RoundAxis, radius: number, angle: number, y: number): Vec3 {
  return [axis.x + radius * Math.sin(angle), y, axis.z + radius * Math.cos(angle)];
}

/** The faces of `block` about `axis`, its curve in `segments` flat steps; its inner side is left out unless `backed`. */
export function arcFacets(axis: RoundAxis, block: ArcBlock, segments: number, backed = false): Facet[] {
  const { from, to, y0, y1, inner, outer } = block;
  const middle = (from + to) / 2;
  const behind = roundPoint(axis, (inner[0] + inner[1] + outer[0] + outer[1]) / 4, middle, (y0 + y1) / 2);
  const corners = (angle: number): readonly [Vec3, Vec3, Vec3, Vec3] => [
    roundPoint(axis, inner[0], angle, y0), roundPoint(axis, outer[0], angle, y0),
    roundPoint(axis, outer[1], angle, y1), roundPoint(axis, inner[1], angle, y1),
  ];
  const facets: Facet[] = [{ corners: corners(from), behind }, { corners: corners(to), behind }];
  for (let i = 0; i < segments; i++) {
    const [a, b] = [corners(from + ((to - from) * i) / segments), corners(from + ((to - from) * (i + 1)) / segments)];
    for (const [k, next] of [[0, 1], [1, 2], [2, 3], ...(backed ? [[3, 0]] : [])]) {
      facets.push({ corners: [a[k], b[k], b[next], a[next]], behind });
    }
  }
  return facets;
}

/** Adds a closed ring of `count` blocks in shades of `color`; `gap` is the share of each block's length left open after it. */
export function addRing(shape: ShapeBuilder, axis: RoundAxis, ring: Ring, count: number, color: number, salt: number, gap = 0.02): void {
  for (let i = 0; i < count; i++) {
    const [from, to] = [(TURN * (i + gap / 2)) / count, (TURN * (i + 1 - gap / 2)) / count];
    const wear = jitter(salt, i, 0.008);
    const block: ArcBlock = { ...ring, from, to, outer: [ring.outer[0] - Math.abs(wear), ring.outer[1] - Math.abs(wear)], y1: ring.y1 + wear / 2 };
    shape.add(facetGeometry(arcFacets(axis, block, count > 12 ? 1 : 2, ring.backed)), shadeVariant(color, salt, i, 0.17), color);
  }
}

/** Adds a round wall about `axis` from the floor up: uneven courses of stone over mortar, open at its top and bottom. */
export function addRoundMasonry(shape: ShapeBuilder, axis: RoundAxis, options: RoundMasonryOptions): void {
  const { salt, radius, height, stones, proud, batter, holes } = options;
  const lean = (y: number): number => (y >= batter.height ? 0 : batter.spread * (1 - y / batter.height) ** 1.4);
  const courses = Math.round(height / options.courseHeight);
  const level = (row: number): number => (row === 0 || row === courses ? 0 : jitter(salt, 900 + row, 0.035)) + (height * row) / courses;
  for (let row = 0; row < courses; row++) {
    const [y0, y1] = [level(row), level(row + 1)];
    const [r0, r1] = [radius + lean(y0), radius + lean(y1)];
    const mortar = { from: 0, to: TURN, y0, y1, inner: [0, 0], outer: [r0 - 0.004, r1 - 0.004] } as const;
    // Only the outer faces: the third of the three that each segment adds after the two ends.
    shape.add(facetGeometry(arcFacets(axis, mortar, LAY.mortarSegments).filter((_, i) => i >= 2 && (i - 2) % 3 === 1)), SHAPE_COLORS.mortar);
    const joint = (i: number): number => (TURN * (i + (row % 2) / 2 + jitter(salt + row * 17, i % stones, 0.2))) / stones;
    for (let i = 0; i < stones; i++) {
      const index = row * stones + i;
      const out = proud * (0.45 + 0.55 * hash2(salt, index, 1));
      for (const [from, to] of besides(joint(i), joint(i + 1), (y0 + y1) / 2, holes)) {
        const slack = LAY.joint / radius;
        const block: ArcBlock = {
          from: from + slack, to: to - slack, y0: y0 + LAY.joint, y1: y1 - LAY.joint,
          inner: [r0 - 0.02, r1 - 0.02], outer: [r0 + out, r1 + out * (0.8 + 0.2 * hash2(salt, index, 6))],
        };
        shape.add(facetGeometry(arcFacets(axis, block, 2)), shadeVariant(SHAPE_COLORS.rubble, salt, index, LAY.shadeSwing), SHAPE_COLORS.rubble);
      }
    }
  }
}

/** The parts of a stone from `from` to `to` at height `y` that no hole cuts away. */
function besides(from: number, to: number, y: number, holes: readonly RoundHole[]): Array<readonly [number, number]> {
  let parts: Array<readonly [number, number]> = [[from, to]];
  for (const { angle, half, bottom, top } of holes) {
    if (y <= bottom || y >= top) continue;
    // A stone may lie across the start of the turn, so the hole is looked for one turn to either side as well.
    for (const middle of [angle - TURN, angle, angle + TURN]) {
      parts = parts.flatMap(([a, b]) => [[a, Math.min(b, middle - half)] as const, [Math.max(a, middle + half), b] as const].filter(([c, d]) => d - c > 0.03));
    }
  }
  return parts;
}
