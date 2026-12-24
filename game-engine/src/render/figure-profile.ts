// Rounded body shapes: a stack of elliptical sections joined into one smooth skin, with hard edges kept where it turns
// sharply (a hat's brim, a belt).
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

/** A cross-section from bottom to top. Colour applies up to the next ring; `fold` is how deep cloth folds
 * cut in (0..1); `pitch` tips the section forward (radians), so that a stack can follow a curve. */
export type Ring = readonly [height: number, width: number, depth: number, color: number, forward?: number, fold?: number, pitch?: number];

/** One rounded piece of a part. `turn` (radians about x, y, z) and then `at` place it in the part's space. */
export interface FigureProfile {
  readonly rings: readonly Ring[];
  readonly sides: number;
  /** Folds around the piece, for rings that have a fold depth. */
  readonly folds?: number;
  readonly turn?: readonly [number, number, number];
  readonly at?: readonly [number, number, number];
}

/** Faces meeting at less than this angle are shaded as one curved surface. */
const CREASE = (50 * Math.PI) / 180;
/** `toCreasedNormals` joins points closer than 0.01, a finger's width on a figure, so it works on an enlarged copy. */
const ENLARGE = 100;

/** Joins the elliptical sections of `profile` without internal caps. The caller owns and disposes the result. */
export function profileGeometry({ rings, sides, folds = 0, turn, at }: FigureProfile): THREE.BufferGeometry {
  const vertices: number[] = [];
  const colors: number[] = [];
  const tint = new THREE.Color();
  const point = (row: number, i: number): void => {
    const [y, w, d, , z = 0, fold = 0, pitch = 0] = rings[row];
    const angle = ((i + 0.5) * 2 * Math.PI) / sides;
    const r = 0.5 * (1 - fold * (0.5 - 0.5 * Math.cos(angle * folds)));
    const out = d * Math.cos(angle) * r;
    vertices.push(w * Math.sin(angle) * r, y - out * Math.sin(pitch), z + out * Math.cos(pitch));
    colors.push(tint.r, tint.g, tint.b);
  };
  const last = rings.length - 1;
  for (let row = 0; row < last; row++) {
    tint.set(rings[row][3]);
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      for (const [r, k] of [[row, i], [row, next], [row + 1, i], [row + 1, i], [row, next], [row + 1, next]]) point(r, k);
    }
  }
  for (let i = 1; i < sides - 1; i++) {
    tint.set(rings[0][3]);
    for (const k of [0, i + 1, i]) point(0, k);
    tint.set(rings[last][3]);
    for (const k of [0, i, i + 1]) point(last, k);
  }
  const geometry = smoothed(vertices, colors);
  if (turn) geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)));
  if (at) geometry.translate(...at);
  return geometry;
}

/** A geometry of loose triangles with smooth normals except at sharp edges. The caller owns and disposes the result. */
export function smoothed(vertices: readonly number[], colors: readonly number[]): THREE.BufferGeometry {
  const flat = new THREE.BufferGeometry();
  flat.setAttribute('position', new THREE.Float32BufferAttribute([...vertices], 3));
  flat.setAttribute('color', new THREE.Float32BufferAttribute([...colors], 3));
  flat.scale(ENLARGE, ENLARGE, ENLARGE);
  return toCreasedNormals(flat, CREASE).scale(1 / ENLARGE, 1 / ENLARGE, 1 / ENLARGE);
}
