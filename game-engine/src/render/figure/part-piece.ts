// The building blocks of figure parts: plain boxes, rounded profiles, and round rods between two points.
import * as THREE from 'three';
import type { ClothDrape } from '../cloth-drape';
import type { FigureProfile } from '../figure-profile';

/** One box of a part, centred on (cx, cz), from y0 to y1; `taper` scales its top face (1 for a plain box). */
export interface PartPiece {
  readonly cx: number;
  readonly cz: number;
  readonly w: number;
  readonly d: number;
  readonly y0: number;
  readonly y1: number;
  readonly color: number;
  readonly taper: number;
}

/** Everything one part is built of. */
export type PartShape = readonly (PartPiece | FigureProfile | ClothDrape)[];
/** A point in a part's own space. */
export type PartPoint = readonly [x: number, y: number, z: number];

/** A box; see `PartPiece`. */
export function piece(cx: number, cz: number, w: number, d: number, y0: number, y1: number, color: number, taper = 1): PartPiece {
  return { cx, cz, w, d, y0, y1, color, taper };
}

/** A round rod from `from` to `to`, `r0` thick (its radius) at the start and `r1` at the end. */
export function rod(from: PartPoint, to: PartPoint, r0: number, r1: number, color: number, sides = 6): FigureProfile {
  const way = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
  const length = way.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
  const { x, y, z } = new THREE.Euler().setFromQuaternion(turn);
  return { sides, turn: [x, y, z], at: from, rings: [[0, 2 * r0, 2 * r0, color], [length, 2 * r1, 2 * r1, color]] };
}
