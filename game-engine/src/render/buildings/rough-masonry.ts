// Rubble masonry: walls of separate, uneven stones over a bed of dark mortar, optionally on a sloped base.
import * as THREE from 'three';
import { hash2 } from '../../sim/rng';
import type { WallFace } from './detail-parts';
import { type Facet, type FaceFrame, faceFrame, facetGeometry, jitter, type Vec3 } from './rough-geometry';
import { shadeVariant } from './shade-variant';
import type { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** An opening in a face, `from..to` along it: no stones are laid there. */
export interface MasonryHole {
  readonly face: WallFace;
  readonly from: number;
  readonly to: number;
  readonly bottom: number;
  readonly top: number;
}

/** How a wall is laid. */
export interface MasonryOptions {
  readonly salt: number;
  /** Mean height of a course and mean length of a stone. */
  readonly courseHeight: number;
  readonly stoneLength: number;
  /** The furthest a stone stands out of the wall. */
  readonly proud: number;
  /** A sloped base: `spread` out at the foot, easing to nothing at `height`. */
  readonly batter?: { readonly height: number; readonly spread: number };
  readonly holes?: readonly MasonryHole[];
  /** The faces to lay; all four when left out. */
  readonly faces?: readonly WallFace[];
}

const ALL_FACES: readonly WallFace[] = ['south', 'north', 'east', 'west'];
/** Half the mortar joint, how far a stone's face is drawn in from its edges, and the moss line. */
const LAY = { joint: 0.007, bevel: 0.016, shadeSwing: 0.2, mossTop: 0.7, moss: 0x4d5239 } as const;

/** Adds the faces of `wall` as uneven courses of stone over mortar. The top and bottom stay open. */
export function addMasonry(shape: ShapeBuilder, wall: BoxSpec, options: MasonryOptions): void {
  const faces = options.faces ?? ALL_FACES;
  faces.forEach((face, i) => layFace(shape, wall, face, { ...options, salt: options.salt + i * 0x101 }));
}

function layFace(shape: ShapeBuilder, wall: BoxSpec, face: WallFace, options: MasonryOptions): void {
  const { salt, courseHeight, proud } = options;
  const frame = faceFrame(wall, face);
  const lean = (y: number): number => leanAt(options.batter, y - wall.y0);
  // The stones of the south and north faces run past the corners to cover the ends of the other two.
  const cover = face === 'south' || face === 'north' ? proud : 0;
  const mortar: Facet[] = [];
  let stone = 0;
  const levels = courseLevels(wall.y0, wall.y1, courseHeight, salt);
  for (let row = 0; row + 1 < levels.length; row++) {
    const [y0, y1] = [levels[row], levels[row + 1]];
    const [l0, l1] = [lean(y0), lean(y1)];
    mortar.push({
      corners: [frame.point(frame.from - l0, y0, l0), frame.point(frame.to + l0, y0, l0), frame.point(frame.to + l1, y1, l1), frame.point(frame.from - l1, y1, l1)],
      behind: frame.point((frame.from + frame.to) / 2, y0, -1),
    });
    for (const [from, to] of runs(frame, face, (y0 + y1) / 2, l1 + cover, options.holes ?? [])) {
      for (const [a, b] of stonesIn(from, to, options.stoneLength, salt + row * 17)) {
        const out = proud * (0.45 + 0.55 * hash2(salt, stone, 1));
        shape.add(stoneGeometry(frame, a, b, y0, y1, l0, l1, out, salt + stone * 3), stoneColor(salt, stone, y0 - wall.y0), SHAPE_COLORS.rubble);
        stone++;
      }
    }
  }
  shape.add(facetGeometry(mortar), SHAPE_COLORS.mortar);
}

/** How far a base of `batter` stands out at `height` above its foot. */
function leanAt(batter: MasonryOptions['batter'], height: number): number {
  if (!batter || height >= batter.height) return 0;
  return batter.spread * (1 - height / batter.height) ** 1.4;
}

/** The heights between courses from `y0` to `y1`, about `step` apart and unevenly spaced. */
function courseLevels(y0: number, y1: number, step: number, salt: number): number[] {
  const count = Math.max(1, Math.round((y1 - y0) / step));
  const mean = (y1 - y0) / count;
  return Array.from({ length: count + 1 }, (_, i) =>
    i === 0 ? y0 : i === count ? y1 : y0 + mean * i + jitter(salt, 900 + i, mean * 0.16));
}

/** The stretches of `face` at height `y` that no hole cuts, widened by `extra` at both ends. */
function runs(frame: FaceFrame, face: WallFace, y: number, extra: number, holes: readonly MasonryHole[]): Array<readonly [number, number]> {
  const cuts = holes.filter((h) => h.face === face && y > h.bottom && y < h.top).sort((a, b) => a.from - b.from);
  const result: Array<readonly [number, number]> = [];
  let start = frame.from - extra;
  for (const cut of cuts) {
    if (cut.from > start) result.push([start, cut.from]);
    start = Math.max(start, cut.to);
  }
  if (frame.to + extra > start) result.push([start, frame.to + extra]);
  return result;
}

/** Splits `from..to` into stones about `length` long, of uneven lengths. */
function stonesIn(from: number, to: number, length: number, salt: number): Array<readonly [number, number]> {
  const count = Math.max(1, Math.round((to - from) / length + jitter(salt, 0, 0.5)));
  const mean = (to - from) / count;
  const at = (i: number): number => (i === 0 ? from : i === count ? to : from + mean * i + jitter(salt, i, mean * 0.3));
  return Array.from({ length: count }, (_, i) => [at(i), at(i + 1)] as const);
}

/** One stone: a front face drawn in from the joint and tilted a little, and the four sides back to the mortar. */
function stoneGeometry(
  frame: FaceFrame, a: number, b: number, y0: number, y1: number, l0: number, l1: number, out: number, salt: number,
): THREE.BufferGeometry {
  const { joint: j, bevel } = LAY;
  const back: Vec3[] = [frame.point(a + j, y0 + j, l0), frame.point(b - j, y0 + j, l0), frame.point(b - j, y1 - j, l1), frame.point(a + j, y1 - j, l1)];
  const inset = (i: number): number => j + bevel * (0.4 + hash2(salt, i, 5));
  const depth = (i: number): number => out * (0.72 + 0.28 * hash2(salt, i, 6));
  const front: Vec3[] = [
    frame.point(a + inset(0), y0 + inset(1), l0 + depth(0)),
    frame.point(b - inset(2), y0 + inset(3), l0 + depth(1)),
    frame.point(b - inset(4), y1 - inset(5), l1 + depth(2)),
    frame.point(a + inset(6), y1 - inset(7), l1 + depth(3)),
  ];
  const behind = frame.point((a + b) / 2, (y0 + y1) / 2, (l0 + l1) / 2 - 0.05);
  const sides = back.map((corner, i): Facet => {
    const next = (i + 1) % 4;
    return { corners: [corner, back[next], front[next], front[i]], behind };
  });
  return facetGeometry([{ corners: front, behind }, ...sides]);
}

const scratch = new THREE.Color();
const moss = new THREE.Color(LAY.moss);

/** A stone's colour: its own shade of grey, greener the nearer the ground it lies. */
function stoneColor(salt: number, index: number, height: number): number {
  scratch.set(shadeVariant(SHAPE_COLORS.rubble, salt, index, LAY.shadeSwing));
  const damp = Math.max(0, 1 - height / LAY.mossTop) * hash2(salt, index, 8);
  return scratch.lerp(moss, 0.75 * damp).getHex();
}
