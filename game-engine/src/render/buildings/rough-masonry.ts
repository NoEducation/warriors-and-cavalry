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
  /** False when the wall has its own core, so no mortar is laid behind the stones. */
  readonly mortar?: boolean;
  /** Joins the end stones of every other course to those of the same wall standing beside this one, hiding the seam. */
  readonly seamless?: boolean;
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
  // The stones of the south and north faces run past the corners to cover the ends of the other two, where those are laid.
  const faces = options.faces ?? ALL_FACES;
  const coverAt = (side: WallFace): number => ((face === 'south' || face === 'north') && faces.includes(side) ? proud : 0);
  const [coverStart, coverEnd] = [coverAt('west'), coverAt('east')];
  // A sloped base widens a face only toward a side that is laid too: elsewhere the wall runs on level into the next one.
  const [startSide, endSide]: readonly WallFace[] = face === 'south' || face === 'north' ? ['west', 'east'] : ['north', 'south'];
  const [startLean, endLean] = [faces.includes(startSide) ? 1 : 0, faces.includes(endSide) ? 1 : 0];
  const mortar: Facet[] = [];
  let stone = 0;
  const levels = courseLevels(wall.y0, wall.y1, courseHeight, salt);
  for (let row = 0; row + 1 < levels.length; row++) {
    const [y0, y1] = [levels[row], levels[row + 1]];
    const [l0, l1] = [lean(y0), lean(y1)];
    mortar.push({
      corners: [frame.point(frame.from - l0 * startLean, y0, l0), frame.point(frame.to + l0 * endLean, y0, l0), frame.point(frame.to + l1 * endLean, y1, l1), frame.point(frame.from - l1 * startLean, y1, l1)],
      behind: frame.point((frame.from + frame.to) / 2, y0, -1),
    });
    for (const [from, to] of runs(frame, face, (y0 + y1) / 2, l1 * startLean + coverStart, l1 * endLean + coverEnd, options.holes ?? [])) {
      const seam = options.seamless === true && row % 2 === 1;
      for (const [a, b] of stonesIn(from, to, options.stoneLength, salt + row * 17)) {
        const ends = [seam && coverStart === 0 && a === frame.from, seam && coverEnd === 0 && b === frame.to] as const;
        const look = ends[0] || ends[1] ? 700 + row : stone; // both halves of a joined stone look the same
        const out = proud * (0.45 + 0.55 * hash2(salt, look, 1));
        shape.add(stoneGeometry(frame, a, b, y0, y1, l0, l1, out, salt + stone * 3, ends), stoneColor(salt, look, y0 - wall.y0), SHAPE_COLORS.rubble);
        stone++;
      }
    }
  }
  if (options.mortar !== false) shape.add(facetGeometry(mortar), SHAPE_COLORS.mortar);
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

/** The stretches of `face` at height `y` that no hole cuts, widened by `before` and `after` at its ends. */
function runs(
  frame: FaceFrame, face: WallFace, y: number, before: number, after: number, holes: readonly MasonryHole[],
): Array<readonly [number, number]> {
  const cuts = holes.filter((h) => h.face === face && y > h.bottom && y < h.top).sort((a, b) => a.from - b.from);
  const result: Array<readonly [number, number]> = [];
  let start = frame.from - before;
  for (const cut of cuts) {
    if (cut.from > start) result.push([start, cut.from]);
    start = Math.max(start, cut.to);
  }
  if (frame.to + after > start) result.push([start, frame.to + after]);
  return result;
}

/** Splits `from..to` into stones about `length` long, of uneven lengths. */
function stonesIn(from: number, to: number, length: number, salt: number): Array<readonly [number, number]> {
  const count = Math.max(1, Math.round((to - from) / length + jitter(salt, 0, 0.5)));
  const mean = (to - from) / count;
  const at = (i: number): number => (i === 0 ? from : i === count ? to : from + mean * i + jitter(salt, i, mean * 0.3));
  return Array.from({ length: count }, (_, i) => [at(i), at(i + 1)] as const);
}

/**
 * One stone: a front face drawn in from the joint and tilted a little, and the four sides back to the mortar. `merged`
 * ends have no joint and a fixed depth, so the stone runs on into the next wall's.
 */
function stoneGeometry(
  frame: FaceFrame, a: number, b: number, y0: number, y1: number, l0: number, l1: number, out: number, salt: number,
  merged: readonly [boolean, boolean],
): THREE.BufferGeometry {
  const { joint: j, bevel } = LAY;
  const [ja, jb] = merged.map((end) => (end ? 0 : j));
  const back: Vec3[] = [frame.point(a + ja, y0 + j, l0), frame.point(b - jb, y0 + j, l0), frame.point(b - jb, y1 - j, l1), frame.point(a + ja, y1 - j, l1)];
  const inset = (i: number): number => j + bevel * (0.4 + hash2(salt, i, 5));
  const across = (i: number): number => (merged[i === 0 || i === 6 ? 0 : 1] ? 0 : inset(i));
  const depth = (i: number): number => out * (merged[i === 0 || i === 3 ? 0 : 1] ? 0.86 : 0.72 + 0.28 * hash2(salt, i, 6));
  const front: Vec3[] = [
    frame.point(a + across(0), y0 + (merged[0] ? j + bevel : inset(1)), l0 + depth(0)),
    frame.point(b - across(2), y0 + (merged[1] ? j + bevel : inset(3)), l0 + depth(1)),
    frame.point(b - across(4), y1 - (merged[1] ? j + bevel : inset(5)), l1 + depth(2)),
    frame.point(a + across(6), y1 - (merged[0] ? j + bevel : inset(7)), l1 + depth(3)),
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
