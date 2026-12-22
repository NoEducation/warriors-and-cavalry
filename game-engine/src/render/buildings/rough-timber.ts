// Hewn timber and wattle and daub: bent posts and beams, and lumpy clay walls with patches fallen off.
import * as THREE from 'three';
import type { WallFace } from './detail-parts';
import { blockFacets, type Facet, faceFrame, facetGeometry, jitter, type Vec3 } from './rough-geometry';
import { shadeVariant } from './shade-variant';
import type { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** Beam and daub tuning, as shares of the beam's thickness and in world units. */
const TIMBER = { bow: 0.22, taper: 0.16, shadeSwing: 0.18 } as const;
const DAUB = { cell: 0.2, bulge: 0.028, lump: 0.01, shadeSwing: 0.05, withy: 0.022 } as const;

/** Adds a hewn beam of side `thickness` from `from` to `to`, a little bent and uneven; `base` picks its surface pattern. */
export function addHewnBeam(
  shape: ShapeBuilder, from: Vec3, to: Vec3, thickness: number, salt: number, color: number = SHAPE_COLORS.oldWood,
  base: number = SHAPE_COLORS.oldWood,
): void {
  const [start, end] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const along = end.clone().sub(start).normalize();
  const side = new THREE.Vector3(0, 1, 0);
  if (Math.abs(along.y) > 0.9) side.set(0, 0, 1);
  const u = new THREE.Vector3().crossVectors(along, side).normalize();
  const v = new THREE.Vector3().crossVectors(along, u);
  const ring = (t: number, k: number): Vec3[] => {
    const bend = k === 1 ? TIMBER.bow * thickness : 0;
    const centre = start.clone().lerp(end, t).addScaledVector(u, jitter(salt, k, bend)).addScaledVector(v, jitter(salt, k + 9, bend));
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b], i): Vec3 => {
      const half = (thickness / 2) * (1 + jitter(salt, 20 + k * 4 + i, TIMBER.taper));
      const p = centre.clone().addScaledVector(u, a * half).addScaledVector(v, b * half);
      return [p.x, p.y, p.z];
    });
  };
  const [low, middle, high] = [ring(0, 0), ring(0.5, 1), ring(1, 2)];
  // Leave out the two hidden faces where the halves meet.
  const facets = [...blockFacets(low, middle).filter((_, i) => i !== 1), ...blockFacets(middle, high).filter((_, i) => i !== 0)];
  shape.add(facetGeometry(facets), shadeVariant(color, salt, 0, TIMBER.shadeSwing), base);
}

/** Where the daub has fallen off a face, in shares of its length and height. */
export interface BarePatch {
  readonly along: number;
  readonly up: number;
  readonly width: number;
  readonly height: number;
}

/** Adds lumpy daub over `face` of `wall`, with the wattle showing in `patch` when there is one. */
export function addDaubWall(shape: ShapeBuilder, wall: BoxSpec, face: WallFace, salt: number, patch?: BarePatch): void {
  const frame = faceFrame(wall, face);
  const [nx, ny] = [Math.ceil((frame.to - frame.from) / DAUB.cell), Math.ceil((wall.y1 - wall.y0) / DAUB.cell)];
  const at = (i: number, j: number): Vec3 => {
    const [s, t] = [i / nx, j / ny];
    const rim = i === 0 || j === 0 || i === nx || j === ny;
    const wobble = (k: number): number => (rim ? 0 : jitter(salt, i * 31 + j + k, DAUB.cell * 0.22));
    const out = 0.004 + DAUB.bulge * Math.sin(Math.PI * s) * Math.sin(Math.PI * t) + Math.abs(jitter(salt, i * 57 + j, DAUB.lump));
    return frame.point(frame.from + s * (frame.to - frame.from) + wobble(400), wall.y0 + t * (wall.y1 - wall.y0) + wobble(800), out);
  };
  const isBare = (i: number, j: number): boolean =>
    patch !== undefined && Math.abs((i + 0.5) / nx - patch.along) < patch.width / 2 && Math.abs((j + 0.5) / ny - patch.up) < patch.height / 2;
  const behind = frame.point((frame.from + frame.to) / 2, (wall.y0 + wall.y1) / 2, -1);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      if (isBare(i, j)) continue;
      const facets: Facet[] = [{ corners: [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], behind }];
      // Damp and splashed mud darken the foot of the wall.
      const color = shadeVariant(j === 0 ? SHAPE_COLORS.dampDaub : SHAPE_COLORS.daub, salt, i * 13 + j, DAUB.shadeSwing);
      shape.add(facetGeometry(facets), color, SHAPE_COLORS.daub);
    }
  }
  if (patch) addWattle(shape, wall, face, salt, patch);
}

/** The woven withies behind a bare patch: a dark hollow, flat rods across it and stakes up it. */
function addWattle(shape: ShapeBuilder, wall: BoxSpec, face: WallFace, salt: number, patch: BarePatch): void {
  const frame = faceFrame(wall, face);
  const [length, height] = [frame.to - frame.from, wall.y1 - wall.y0];
  const [a0, a1] = [patch.along - patch.width / 2, patch.along + patch.width / 2].map((s) => frame.from + s * length);
  const [y0, y1] = [patch.up - patch.height / 2, patch.up + patch.height / 2].map((t) => wall.y0 + t * height);
  const behind = frame.point((a0 + a1) / 2, (y0 + y1) / 2, -1);
  const strip = (l: number, r: number, b: number, t: number, out: number, color: number): void => {
    const corners = [frame.point(l, b, out), frame.point(r, b, out), frame.point(r, t, out), frame.point(l, t, out)];
    shape.add(facetGeometry([{ corners, behind }]), color);
  };
  strip(a0, a1, y0, y1, 0.001, SHAPE_COLORS.windowDark);
  const rods = Math.floor((y1 - y0) / (DAUB.withy * 1.6));
  for (let i = 0; i < rods; i++) {
    const y = y0 + (i + 0.5) * ((y1 - y0) / rods) + jitter(salt, 60 + i, 0.004);
    strip(a0, a1, y - DAUB.withy / 2, y + DAUB.withy / 2, 0.003 + 0.003 * (i % 2), shadeVariant(SHAPE_COLORS.wattle, salt, i, 0.25));
  }
}
