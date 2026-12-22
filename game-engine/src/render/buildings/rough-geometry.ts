// Irregular geometry for hand-built walls and timber: facets, boxes with knocked corners, and the frame of a wall face.
// Every irregularity is a hash of a salt, so a model comes out the same each time it is built.
import * as THREE from 'three';
import { hash2 } from '../../sim/rng';
import type { WallFace } from './detail-parts';
import type { BoxSpec } from './shape-parts';

/** A point in a building's local coordinates. */
export type Vec3 = readonly [number, number, number];

/** A flat piece of surface: three or more corners in order round it, and a point on its inner side. */
export interface Facet {
  readonly corners: readonly Vec3[];
  readonly behind: Vec3;
}

/** A fixed pseudo-random offset in `-amount..amount` for part `index` of `salt`. */
export function jitter(salt: number, index: number, amount: number): number {
  return amount * (2 * hash2(salt, index, 0) - 1);
}

/** The mean of `points`. */
export function centreOf(points: readonly Vec3[]): Vec3 {
  const sum = (k: 0 | 1 | 2): number => points.reduce((total, p) => total + p[k], 0) / points.length;
  return [sum(0), sum(1), sum(2)];
}

/** A new non-indexed geometry of `facets`, each turned to face away from its `behind` point. */
export function facetGeometry(facets: readonly Facet[]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (const { corners, behind } of facets) {
    for (let i = 1; i + 1 < corners.length; i++) {
      const [a, b, c] = [corners[0], corners[i], corners[i + 1]];
      if (facesAway(a, b, c, behind)) positions.push(...a, ...b, ...c);
      else positions.push(...a, ...c, ...b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Whether triangle `a b c`, wound counter-clockwise, faces away from `behind`. */
function facesAway(a: Vec3, b: Vec3, c: Vec3, behind: Vec3): boolean {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  return nx * (a[0] - behind[0]) + ny * (a[1] - behind[1]) + nz * (a[2] - behind[2]) >= 0;
}

/** The six sides of a solid with corner rings `low` and `high` (four corners each, in the same order). */
export function blockFacets(low: readonly Vec3[], high: readonly Vec3[]): Facet[] {
  const behind = centreOf([...low, ...high]);
  const sides = low.map((corner, i) => {
    const next = (i + 1) % low.length;
    return { corners: [corner, low[next], high[next], high[i]], behind };
  });
  return [{ corners: low, behind }, { corners: high, behind }, ...sides];
}

/**
 * A new box geometry inside `spec` whose corners are knocked in by up to `amount`: a hewn stone or block. Its highest
 * corner stays at `y1`. `open` leaves out the bottom, for a block that stands on another.
 */
export function roughBox(spec: BoxSpec, amount: number, salt: number, open = false): THREE.BufferGeometry {
  const lowest = Math.min(...[4, 5, 6, 7].map((index) => hash2(salt, index, 2))) * amount;
  const ring = (top: boolean): Vec3[] =>
    [[0, 0], [1, 0], [1, 1], [0, 1]].map(([east, south], i): Vec3 => {
      const index = (top ? 4 : 0) + i;
      const dent = (axis: number): number => amount * hash2(salt, index, axis);
      return [
        east ? spec.x1 - dent(1) : spec.x0 + dent(1),
        top ? spec.y1 - dent(2) + lowest : spec.y0 + dent(2),
        south ? spec.z1 - dent(3) : spec.z0 + dent(3),
      ];
    });
  return facetGeometry(blockFacets(ring(false), ring(true)).slice(open ? 1 : 0));
}

/** One face of a wall box: where it starts and ends along itself, and its points by distance along, height and depth. */
export interface FaceFrame {
  readonly from: number;
  readonly to: number;
  /** The point at `along`, height `y`, standing `out` proud of the face. */
  readonly point: (along: number, y: number, out: number) => Vec3;
}

/** The frame of `face` of `wall`; `along` is world x on south and north, world z on east and west. */
export function faceFrame(wall: BoxSpec, face: WallFace): FaceFrame {
  switch (face) {
    case 'south':
      return { from: wall.x0, to: wall.x1, point: (a, y, out) => [a, y, wall.z1 + out] };
    case 'north':
      return { from: wall.x0, to: wall.x1, point: (a, y, out) => [a, y, wall.z0 - out] };
    case 'east':
      return { from: wall.z0, to: wall.z1, point: (a, y, out) => [wall.x1 + out, y, a] };
    default:
      return { from: wall.z0, to: wall.z1, point: (a, y, out) => [wall.x0 - out, y, a] };
  }
}
