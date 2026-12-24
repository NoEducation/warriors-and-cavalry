// Cloth or leather laid over a horse's back: it follows the back, hangs down both sides and ends in a pointed hem.
import * as THREE from 'three';
import { smoothed } from './figure-profile';

/** A cross-section: distance forward, half its width, the height of its top and of its hem. */
export type DrapeStation = readonly [z: number, half: number, top: number, hem: number];

/** One cloth. The stations run from back to front. */
export interface ClothDrape {
  readonly stations: readonly DrapeStation[];
  /** How many strips to cut the length into; every other seam hangs `point` lower and stands out by `fold` (a share of the width). */
  readonly strips: number;
  readonly point: number;
  readonly fold: number;
  /** Null leaves out the cloth between the borders, or the border: each half can then be a part with its own tint. */
  readonly color: number | null;
  readonly trim: number | null;
  /** The height of the border along the hem. */
  readonly border: number;
  readonly lining: number;
}

/** Angles from the side of the back up to its middle, in shares of a quarter turn. */
const ARC = [0, 0.36, 0.7, 1] as const;

/** Half a section from the hem to the middle of the back: distances out and heights. */
function halfSection([, half, top, hem]: DrapeStation, drape: ClothDrape, low: boolean): (readonly [number, number])[] {
  const axis = top - 0.95 * half;
  const drop = hem - (low ? drape.point : 0);
  const out = half * (1 + (low ? drape.fold : 0));
  const over = ARC.map((share): readonly [number, number] => {
    const angle = (share * Math.PI) / 2;
    return [half * Math.cos(angle), axis + (top - axis) * Math.sin(angle)];
  });
  return [[out, drop], [out - 0.002, drop + drape.border], ...over];
}

/** The station `share` (0..1) of the way along `stations`. */
function stationAt(stations: readonly DrapeStation[], share: number): DrapeStation {
  const place = share * (stations.length - 1);
  const i = Math.min(stations.length - 2, Math.floor(place));
  const mix = (k: 0 | 1 | 2 | 3): number => stations[i][k] + (stations[i + 1][k] - stations[i][k]) * (place - i);
  return [mix(0), mix(1), mix(2), mix(3)];
}

/** Builds the cloth, its lower parts lined inside. The caller owns and disposes the result. */
export function drapeGeometry(drape: ClothDrape): THREE.BufferGeometry {
  const sections = Array.from({ length: drape.strips + 1 }, (_, i) => {
    const station = stationAt(drape.stations, i / drape.strips);
    const half = halfSection(station, drape, i % 2 === 1);
    const whole = [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y] as const)];
    return whole.map(([x, y]) => [x, y, station[0]] as const);
  });
  const vertices: number[] = [];
  const colors: number[] = [];
  const tint = new THREE.Color();
  const last = sections[0].length - 2;
  for (let i = 0; i < drape.strips; i++) {
    const [back, front] = [sections[i], sections[i + 1]];
    for (let k = 0; k <= last; k++) {
      const [a, b, c, d] = [back[k], back[k + 1], front[k + 1], front[k]];
      const add = (color: number | null, corners: readonly (readonly [number, number, number])[]): void => {
        if (color === null) return;
        tint.set(color);
        for (const corner of corners) {
          vertices.push(...corner);
          colors.push(tint.r, tint.g, tint.b);
        }
      };
      const color = k === 0 || k === last ? drape.trim : drape.color;
      add(color, [a, b, c, a, c, d]);
      if (k < 2 || k > last - 2) add(color === null ? null : drape.lining, [a, c, b, a, d, c]);
    }
  }
  return smoothed(vertices, colors);
}
