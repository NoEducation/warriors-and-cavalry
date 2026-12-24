// Pointed windows in carved frames with coloured glass, the rose window, and the pointed portal.
import { hash2 } from '../../../sim/rng';
import type { FaceSpot } from '../detail-parts';
import { type FaceFrame, faceFrame, facetGeometry } from '../rough-geometry';
import { rect, slab } from '../rough-openings';
import type { ShapeBuilder } from '../shape-builder';
import { SHAPE_COLORS as C } from '../shape-parts';
import { GOTHIC_COLORS as G } from './gothic-plan';

type Outline = Array<readonly [number, number]>;

/** Window tuning in world units: segments of half an arch, how far glass and frame stand out, the frame's width. */
const WINDOW = { segments: 3, glass: 0.014, frame: 0.055, border: 0.05, mullion: 0.022, pane: 0.11 } as const;

/** Where the arch of the opening at `at` springs from its straight sides. */
const springOf = (at: FaceSpot): number => at.bottom + at.height - (at.width / 2) * Math.sqrt(3);

/** The outline of a pointed opening at `at`, `grow` wider all round, from its left foot over the point to its right foot. */
function pointedOutline(at: FaceSpot, grow = 0): Outline {
  const half = at.width / 2;
  const [radius, spring] = [at.width + grow, springOf(at)];
  const top = Math.acos(half / radius);
  const arc = Array.from({ length: WINDOW.segments + 1 }, (_, i) => (top * i) / WINDOW.segments);
  const right = arc.map((angle): readonly [number, number] => [at.along - half + radius * Math.cos(angle), spring + radius * Math.sin(angle)]);
  const left = right.slice(0, -1).map(([a, y]): readonly [number, number] => [2 * at.along - a, y]);
  return [[at.along - half - grow, at.bottom], ...left, ...right.reverse(), [at.along + half + grow, at.bottom]];
}

/** Adds a carved band between the outlines `inner` and `outer`, `out` proud of the face. */
function addTrim(shape: ShapeBuilder, frame: FaceFrame, inner: Outline, outer: Outline, out: number, color: number): void {
  for (let i = 0; i + 1 < inner.length; i++) {
    const facets = slab(frame, [inner[i], inner[i + 1], outer[i + 1], outer[i]], out);
    shape.add(facetGeometry([facets[0], facets[1], facets[3]]), color);
  }
}

/** Adds one flat piece of glass or shadow with outline `ring`. */
function addPane(shape: ShapeBuilder, frame: FaceFrame, ring: Outline, color: number, out: number = WINDOW.glass): void {
  shape.add(facetGeometry(slab(frame, ring, out).slice(0, 1)), color);
}

/** Adds a tall pointed window at `at`: two lights of coloured panes under a glazed head, in a carved frame with a sill. */
export function addLancet(shape: ShapeBuilder, at: FaceSpot, salt: number): void {
  const frame = faceFrame(at.wall, at.face);
  const outline = pointedOutline(at);
  const spring = springOf(at);
  const rows = Math.max(1, Math.round((spring - at.bottom) / WINDOW.pane));
  const step = (spring - at.bottom) / rows;
  const glass = (index: number): number => G.glass[Math.floor(hash2(salt, index, 0) * G.glass.length)];
  for (let i = 0; i < rows; i++) {
    for (const [side, a] of [at.along - at.width / 2, at.along].entries()) {
      const y = at.bottom + i * step;
      addPane(shape, frame, rect(a, a + at.width / 2, y, y + step), glass(i * 2 + side));
    }
  }
  addPane(shape, frame, outline.slice(1, -1), glass(90));
  const half = WINDOW.mullion / 2;
  shape.add(facetGeometry(slab(frame, rect(at.along - half, at.along + half, at.bottom, spring + at.width * 0.45), 0.035)), G.carved);
  addTrim(shape, frame, outline, pointedOutline(at, WINDOW.border), WINDOW.frame, G.carved);
  const reach = at.width / 2 + WINDOW.border + 0.02;
  shape.add(facetGeometry(slab(frame, rect(at.along - reach, at.along + reach, at.bottom - 0.05, at.bottom), 0.08)), G.carved);
}

const circle = (along: number, y: number, r: number, count: number): Outline =>
  Array.from({ length: count + 1 }, (_, i) => {
    const angle = (2 * Math.PI * i) / count;
    return [along + r * Math.sin(angle), y + r * Math.cos(angle)] as const;
  });

/** Adds the rose window, a wheel of coloured petals round a golden heart, centred at (`along`, `y`) with radius `r`. */
export function addRose(shape: ShapeBuilder, frame: FaceFrame, along: number, y: number, r: number): void {
  const count = 16;
  const [heart, ring, rim, edge] = [r * 0.26, r * 0.62, r, r * 1.2].map((radius) => circle(along, y, radius, count));
  addPane(shape, frame, heart.slice(0, -1), G.crest, 0.03);
  for (let i = 0; i < count; i++) {
    addPane(shape, frame, [heart[i], heart[i + 1], ring[i + 1], ring[i]], G.glass[i % 2 === 0 ? 1 : 2]);
    addPane(shape, frame, [ring[i], ring[i + 1], rim[i + 1], rim[i]], G.glass[(i >> 1) % 2 === 0 ? 4 : 0]);
  }
  addTrim(shape, frame, rim, edge, 0.07, G.carved);
  for (let i = 0; i < count; i += 2) {
    const [[a0, y0], [a1, y1]] = [heart[i], rim[i]];
    const [da, dy] = [((y1 - y0) / r) * 0.012, ((a0 - a1) / r) * 0.012];
    const spoke: Outline = [[a0 - da, y0 - dy], [a1 - da, y1 - dy], [a1 + da, y1 + dy], [a0 + da, y0 + dy]];
    addPane(shape, frame, spoke, G.carved, 0.035);
  }
}

/** Adds the portal at `at`: plank doors deep in three stepped pointed arches, with a glazed head. */
export function addPortal(shape: ShapeBuilder, at: FaceSpot): void {
  const frame = faceFrame(at.wall, at.face);
  const spring = springOf(at);
  addPane(shape, frame, pointedOutline(at).slice(1, -1), G.glass[4]);
  for (let i = 0; i < 6; i++) {
    const a = at.along - at.width / 2 + (at.width * i) / 6;
    shape.add(facetGeometry(slab(frame, rect(a + 0.003, a + at.width / 6 - 0.003, at.bottom, spring), 0.02)), C.door);
  }
  for (const share of [0.25, 0.75]) {
    const y = at.bottom + (spring - at.bottom) * share;
    shape.add(facetGeometry(slab(frame, rect(at.along - at.width / 2, at.along + at.width / 2, y, y + 0.025), 0.03)), C.iron);
  }
  for (const [i, grow] of [0, 0.045, 0.09].entries()) {
    addTrim(shape, frame, pointedOutline(at, grow), pointedOutline(at, grow + 0.045), 0.04 + i * 0.03, i === 1 ? G.ashlar : G.carved);
  }
}
