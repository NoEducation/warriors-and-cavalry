// Openings in hand-built walls: plank doors, propped shutters, arrow loops and round stone arches.
import type { FaceSpot } from './detail-parts';
import { type Facet, type FaceFrame, blockFacets, faceFrame, facetGeometry, jitter, type Vec3 } from './rough-geometry';
import type { MasonryHole } from './rough-masonry';
import { addHewnBeam } from './rough-timber';
import { shadeVariant } from './shade-variant';
import type { ShapeBuilder } from './shape-builder';
import { SHAPE_COLORS } from './shape-parts';

/** Opening tuning in world units: the dressed stones round an arch or a loop, and their count over a narrow or a wide arch. */
const DRESSED = { width: 0.075, joint: 0.006, voussoirs: 5, wideVoussoirs: 7, wide: 0.3, jambStone: 0.17, shadeSwing: 0.14 } as const;

/** A block on a face from outline `ring` (along, height), standing from the wall out to `out`; its back is left out. */
export function slab(frame: FaceFrame, ring: ReadonlyArray<readonly [number, number]>, out: number): Facet[] {
  const at = (depth: number): Vec3[] => ring.map(([a, y]) => frame.point(a, y, depth));
  return blockFacets(at(0), at(out)).slice(1); // the back is against the wall
}

/** The outline of an upright rectangle on a face. */
export const rect = (a0: number, a1: number, y0: number, y1: number): Array<readonly [number, number]> => [[a0, y0], [a1, y0], [a1, y1], [a0, y1]];

/** The hole masonry must leave for the opening at `at`: the opening and the dressed stones round it. */
export function openingHole(at: FaceSpot): MasonryHole {
  const reach = at.width / 2 + DRESSED.width * 0.7;
  return { face: at.face, from: at.along - reach, to: at.along + reach, bottom: at.bottom, top: at.bottom + at.height };
}

/** Adds a door of uneven planks on iron straps, `out` proud of the wall; `topAt` gives each plank's top. */
function addPlanks(shape: ShapeBuilder, at: FaceSpot, out: number, salt: number, topAt: (along: number) => number): void {
  const frame = faceFrame(at.wall, at.face);
  const count = Math.max(3, Math.round(at.width / 0.07));
  const left = at.along - at.width / 2;
  for (let i = 0; i < count; i++) {
    const [a, b] = [left + (at.width * i) / count, left + (at.width * (i + 1)) / count];
    const ring = [[a + 0.003, at.bottom], [b - 0.003, at.bottom], [b - 0.003, topAt(b)], [a + 0.003, topAt(a)]] as const;
    shape.add(facetGeometry(slab(frame, ring, out + jitter(salt, i, 0.006))), shadeVariant(SHAPE_COLORS.door, salt, i, 0.3), SHAPE_COLORS.door);
  }
  for (const share of [0.18, 0.62]) {
    const y = at.bottom + at.height * share;
    shape.add(facetGeometry(slab(frame, rect(left + 0.01, left + at.width * 0.86, y, y + 0.028), out + 0.014)), SHAPE_COLORS.iron);
  }
  const ring = left + at.width * 0.84;
  shape.add(facetGeometry(slab(frame, rect(ring - 0.02, ring + 0.015, y0Ring(at), y0Ring(at) + 0.04), out + 0.03)), SHAPE_COLORS.iron);
}

const y0Ring = (at: FaceSpot): number => at.bottom + at.height * 0.42;

/** Adds a cottage door at `at`: planks between two crooked posts under a hewn lintel. */
export function addPlankDoor(shape: ShapeBuilder, at: FaceSpot, salt: number): void {
  const frame = faceFrame(at.wall, at.face);
  const [l, r, top] = [at.along - at.width / 2, at.along + at.width / 2, at.bottom + at.height];
  addPlanks(shape, at, 0.04, salt, (a) => top - 0.004 - Math.abs(jitter(salt, Math.round(a * 100), 0.012)));
  addHewnBeam(shape, frame.point(l - 0.03, at.bottom - 0.03, 0.03), frame.point(l - 0.02, top, 0.03), 0.075, salt + 1);
  addHewnBeam(shape, frame.point(r + 0.03, at.bottom - 0.03, 0.03), frame.point(r + 0.02, top, 0.03), 0.075, salt + 2);
  addHewnBeam(shape, frame.point(l - 0.1, top + 0.035, 0.04), frame.point(r + 0.1, top + 0.02, 0.04), 0.09, salt + 3);
}

/** Adds a small unglazed opening at `at` with a board shutter hung from its top and propped open on a stick. */
export function addPropShutter(shape: ShapeBuilder, at: FaceSpot, salt: number): void {
  const frame = faceFrame(at.wall, at.face);
  const [l, r, top] = [at.along - at.width / 2, at.along + at.width / 2, at.bottom + at.height];
  shape.add(facetGeometry(slab(frame, rect(l, r, at.bottom, top), 0.04)), SHAPE_COLORS.windowDark);
  for (const [i, share] of [0.33, 0.67].entries()) {
    const a = l + at.width * share;
    addHewnBeam(shape, frame.point(a, at.bottom, 0.045), frame.point(a, top, 0.045), 0.02, salt + 10 + i);
  }
  addHewnBeam(shape, frame.point(l - 0.05, at.bottom - 0.02, 0.045), frame.point(r + 0.05, at.bottom - 0.01, 0.045), 0.05, salt + 1);
  addHewnBeam(shape, frame.point(l - 0.05, top + 0.02, 0.045), frame.point(r + 0.05, top + 0.03, 0.045), 0.05, salt + 2);
  const reach = 0.13;
  const low = top - at.height * 0.42;
  const boards = 3;
  for (let i = 0; i < boards; i++) {
    const [a, b] = [l + (at.width * i) / boards, l + (at.width * (i + 1)) / boards - 0.005];
    const drop = low + jitter(salt, i, 0.01);
    const lower = [frame.point(a, top, 0.06), frame.point(b, top, 0.06), frame.point(b, drop, reach), frame.point(a, drop, reach)];
    const upper = lower.map(([x, y, z]): Vec3 => [x, y + 0.022, z]);
    shape.add(facetGeometry(blockFacets(lower, upper)), shadeVariant(SHAPE_COLORS.oldWood, salt, 20 + i, 0.2));
  }
  addHewnBeam(shape, frame.point(at.along, at.bottom, 0.05), frame.point(at.along, low, reach - 0.01), 0.018, salt + 4);
}

/** Adds the dressed stones up both sides of the opening at `at`, from its foot to height `top`. */
function addJambs(shape: ShapeBuilder, at: FaceSpot, top: number, out: number, salt: number): void {
  const frame = faceFrame(at.wall, at.face);
  const count = Math.max(1, Math.round((top - at.bottom) / DRESSED.jambStone));
  const step = (top - at.bottom) / count;
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const inner = at.along + side * (at.width / 2);
      const outer = inner + side * (DRESSED.width + (i % 2) * 0.03);
      const y = at.bottom + i * step;
      const ring = rect(Math.min(inner, outer), Math.max(inner, outer), y + DRESSED.joint, y + step - DRESSED.joint);
      const index = i * 2 + (side + 1) / 2;
      shape.add(facetGeometry(slab(frame, ring, out + jitter(salt, index, 0.008))), dressed(salt, index), SHAPE_COLORS.rubble);
    }
  }
}

const dressed = (salt: number, index: number): number => shadeVariant(SHAPE_COLORS.dressedStone, salt, index, DRESSED.shadeSwing);

/** Adds an arrow loop at `at`: a dark slit between dressed stones, `out` proud, under a stone lintel. */
export function addLoop(shape: ShapeBuilder, at: FaceSpot, out: number, salt: number): void {
  const frame = faceFrame(at.wall, at.face);
  const [l, r, top] = [at.along - at.width / 2, at.along + at.width / 2, at.bottom + at.height];
  shape.add(facetGeometry(slab(frame, rect(l, r, at.bottom, top), 0.006).slice(0, 1)), SHAPE_COLORS.windowDark);
  addJambs(shape, at, top, out, salt);
  const w = DRESSED.width;
  shape.add(facetGeometry(slab(frame, rect(l - w - 0.02, r + w + 0.01, top, top + 0.075), out + 0.008)), dressed(salt, 90), SHAPE_COLORS.rubble);
}

/** Adds a round-headed opening at `at` in dressed stone, `out` proud: a plank door in it, a dark window, or a way through. */
export function addRoundArch(shape: ShapeBuilder, at: FaceSpot, out: number, salt: number, filling: 'door' | 'dark' | 'open'): void {
  const frame = faceFrame(at.wall, at.face);
  const radius = at.width / 2;
  const count = at.width > DRESSED.wide ? DRESSED.wideVoussoirs : DRESSED.voussoirs;
  const spring = at.bottom + at.height - radius;
  const topAt = (a: number): number => spring + Math.sqrt(Math.max(0, radius ** 2 - (a - at.along) ** 2));
  const onArc = (r: number, angle: number): readonly [number, number] => [at.along - r * Math.cos(angle), spring + r * Math.sin(angle)];
  const angles = Array.from({ length: count + 1 }, (_, i) => (Math.PI * i) / count);
  if (filling === 'door') addPlanks(shape, at, 0.015, salt, topAt);
  else if (filling === 'dark') {
    const ring = [[at.along + radius, at.bottom] as const, [at.along - radius, at.bottom] as const, ...angles.map((angle) => onArc(radius, angle))];
    shape.add(facetGeometry(slab(frame, ring, 0.006).slice(0, 1)), SHAPE_COLORS.windowDark);
  }
  addJambs(shape, at, spring, out, salt + 1);
  for (let i = 0; i < count; i++) {
    const [from, to] = [angles[i] + 0.02, angles[i + 1] - 0.02];
    const reach = radius + DRESSED.width * 1.25 + jitter(salt, 40 + i, 0.012);
    const ring = [onArc(radius, from), onArc(reach, from), onArc(reach, to), onArc(radius, to)];
    shape.add(facetGeometry(slab(frame, ring, out + jitter(salt, 50 + i, 0.008))), dressed(salt, 60 + i), SHAPE_COLORS.rubble);
  }
}
