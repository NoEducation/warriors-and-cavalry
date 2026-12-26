// What the defence technologies add to the castle pieces: sloped buttresses, bands of dressed stone and iron, spikes.
import * as THREE from 'three';
import type { Facing } from '../../../sim/facing';
import { ALL_SIDES } from '../battlements';
import type { WallFace } from '../detail-parts';
import { blockFacets, type FaceFrame, faceFrame, facetGeometry, jitter, type Vec3 } from '../rough-geometry';
import { rect, slab } from '../rough-openings';
import { shadeVariant } from '../shade-variant';
import type { ShapeBuilder } from '../shape-builder';
import { type BoxSpec, SHAPE_COLORS as C } from '../shape-parts';

const SALT = 0x9d3;

/** A buttress on a face: where along it, how wide and tall, and how far its foot and its head stand out. */
interface Buttress {
  readonly along: number;
  readonly width: number;
  readonly top: number;
  readonly foot: number;
  readonly head: number;
}

/** Adds a sloped buttress in three courses of dressed stone, each a little narrower than the one under it. */
export function addButtress(shape: ShapeBuilder, frame: FaceFrame, at: Buttress, salt: number): void {
  const courses = 3;
  for (let i = 0; i < courses; i++) {
    const [low, high] = [i / courses, (i + 1) / courses];
    const half = (at.width / 2) * (1 - 0.1 * i);
    const out = (share: number): number => at.foot + (at.head - at.foot) * share;
    const ring = (share: number): Vec3[] => {
      const y = at.top * share - (share === 0 ? 0.03 : 0);
      return [frame.point(at.along - half, y, 0), frame.point(at.along + half, y, 0), frame.point(at.along + half, y, out(share)), frame.point(at.along - half, y, out(share))];
    };
    shape.add(facetGeometry(blockFacets(ring(low), ring(high))), shadeVariant(C.dressedStone, salt, i, 0.2), C.rubble);
  }
}

/** Adds a band along the whole of a face from `y0` to `y1`, standing `out` proud, in `pieces` lengths of `color`. */
export function addBand(shape: ShapeBuilder, frame: FaceFrame, y0: number, y1: number, out: number, pieces: number, color: number, salt: number): void {
  const step = (frame.to - frame.from) / pieces;
  for (let i = 0; i < pieces; i++) {
    const a = frame.from + i * step;
    shape.add(facetGeometry(slab(frame, rect(a + 0.003, a + step - 0.003, y0, y1), out + jitter(salt, i, 0.004))), shadeVariant(color, salt, i, 0.16), color);
  }
}

/** Adds iron studs along a face at height `y`, on something `out` proud. */
export function addStuds(shape: ShapeBuilder, frame: FaceFrame, y: number, out: number, count: number): void {
  const step = (frame.to - frame.from) / count;
  for (let i = 0; i < count; i++) {
    const a = frame.from + (i + 0.5) * step;
    shape.add(facetGeometry(slab(frame, rect(a - 0.016, a + 0.016, y - 0.016, y + 0.016), out + 0.016)), C.steel);
  }
}

/** Adds an iron spike standing on (x, y, z). */
export function addSpike(shape: ShapeBuilder, x: number, y: number, z: number, height: number): void {
  shape.add(new THREE.ConeGeometry(0.03, height, 5).translate(x, y + height / 2, z), C.iron);
}

/** The height of the plain wall's core, which the measures of the improvements are given for. */
const WALL_CORE = 1.13;

/** A wall's improvements on its open `sides`: a buttress on each, then bands of dressed stone tied with iron; as high up as its `core` is tall. */
export function addWallWorks(shape: ShapeBuilder, core: BoxSpec, sides: readonly Facing[], level: number): void {
  const up = core.y1 / WALL_CORE;
  sides.forEach((side, i) => {
    const frame = faceFrame(core, side);
    if (level >= 1) addButtress(shape, frame, { along: 0.5, width: 0.32, top: 0.82 * up, foot: 0.2, head: 0.075 }, SALT + i * 10);
    if (level < 2) return;
    addBand(shape, frame, 0.9 * up, 0.9 * up + 0.12, 0.075, 2, C.dressedStone, SALT + 100 + i * 10);
    addBand(shape, frame, 0.34 * up, 0.34 * up + 0.08, 0.07, 2, C.dressedStone, SALT + 200 + i * 10);
    addStuds(shape, frame, 0.9 * up + 0.06, 0.075, 3);
  });
}

/** A Tower's improvements on its shaft: buttresses at every corner, then iron bands and spikes round the crown at `top`. */
export function addTowerWorks(shape: ShapeBuilder, shaft: BoxSpec, crown: Omit<BoxSpec, 'y0' | 'y1'>, top: number, level: number): void {
  ALL_SIDES.forEach((side: WallFace, i) => {
    const frame = faceFrame(shaft, side);
    if (level >= 1) {
      for (const along of [frame.from + 0.15, frame.to - 0.15]) {
        addButtress(shape, frame, { along, width: 0.28, top: 1.62, foot: 0.19, head: 0.07 }, SALT + 300 + i * 10 + Math.round(along));
      }
    }
    if (level < 2) return;
    for (const [k, y] of [1.16, 1.78].entries()) {
      addBand(shape, frame, y, y + 0.09, 0.085, 1, C.iron, SALT + 400 + i * 10 + k);
      addStuds(shape, frame, y + 0.045, 0.085, 7);
    }
  });
  if (level < 2) return;
  for (const x of [crown.x0 + 0.08, crown.x1 - 0.08]) for (const z of [crown.z0 + 0.08, crown.z1 - 0.08]) addSpike(shape, x, top, z, 0.42);
}

/** A Gate's improvement: iron straps and studs over the gallery above both mouths, and spikes along its roof ridge. */
export function addGateWorks(shape: ShapeBuilder, gallery: BoxSpec, ridge: number): void {
  for (const [i, face] of (['east', 'west'] as const).entries()) {
    const frame = faceFrame(gallery, face);
    for (const [k, y] of [gallery.y0 + 0.08, gallery.y0 + 0.25].entries()) {
      addBand(shape, frame, y, y + 0.07, 0.042, 1, C.iron, SALT + 500 + i * 10 + k);
      addStuds(shape, frame, y + 0.035, 0.042, 5);
    }
  }
  for (const x of [0.12, 0.37, 0.63, 0.88]) addSpike(shape, x, ridge - 0.04, (gallery.z0 + gallery.z1) / 2, 0.24);
}
