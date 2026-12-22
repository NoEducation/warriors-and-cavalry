// The standing wheat of one farm: drilled rows of dense stalks with ears nodding out of them, and the material that
// colours them and sways them in the wind.
import * as THREE from 'three';
import { hash2 } from '../sim/rng';
import { WheatFarmShape } from './buildings/wheat-farm-shape';

/** Wheat tuning, in world units; heights are shares of the crop's current height. */
export const WHEAT_CONFIG = Object.freeze({
  /** Distance between rows and between the clumps along a row, and half a row's width at the ground. */
  rowPitch: 0.15,
  clump: 0.15,
  halfWidth: 0.07,
  /** Height of the stalks' ragged top and how far it wanders. */
  stalks: 0.7,
  ragged: 0.07,
  /** Ears per clump, their half width and their length. */
  ears: 5,
  earWidth: 0.017,
  earLength: 0.24,
  /** Brightness at the foot of the stalks, at their top and on the ears; the material's colour is multiplied by it. */
  footShade: 0.32,
  topShade: 0.72,
  earShade: 1.1,
  /** How far the tips sway, in world units. */
  sway: 0.045,
});
const SALT = 0x77e;

/** Corner positions, lighting normals and brightness of the triangles gathered so far. */
interface Triangles {
  readonly positions: number[];
  readonly normals: number[];
  readonly shades: number[];
}
type Point = readonly [x: number, y: number, z: number, shade: number];

/** A new geometry of a field one unit tall standing on y = 0, in the farm's own coordinates. */
export function wheatGeometry(width: number, depth: number): THREE.BufferGeometry {
  const { rowPitch, halfWidth } = WHEAT_CONFIG;
  const { fieldInset: inset, path, yard } = WheatFarmShape;
  const out: Triangles = { positions: [], normals: [], shades: [] };
  const first = inset + halfWidth;
  const rows = Math.floor((width - 2 * first) / rowPitch) + 1;
  const margin = (width - (rows - 1) * rowPitch) / 2;
  for (let row = 0; row < rows; row++) {
    const x = margin + row * rowPitch;
    if (x + halfWidth > path.west && x - halfWidth < path.east) continue;
    addRow(out, x, x < yard.east ? yard.south : inset, depth - inset, row);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(out.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(out.normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(out.shades.flatMap((s) => [s, s, s * 0.94]), 3));
  return geometry;
}

/** One row along z at `x`: two ragged sides leaning together, with ears standing out of the top. */
function addRow(out: Triangles, x: number, z0: number, z1: number, row: number): void {
  const c = WHEAT_CONFIG;
  const clumps = Math.max(1, Math.round((z1 - z0) / c.clump));
  const random = (i: number, k: number): number => hash2(SALT + row * 64 + k, i, 0);
  const swing = (i: number, k: number): number => 2 * random(i, k) - 1;
  const z = (i: number): number => z0 + ((z1 - z0) * i) / clumps;
  const foot = (i: number, side: number): Point => [x + side * c.halfWidth * (0.85 + 0.15 * random(i, 1)), 0, z(i), c.footShade];
  const top = (i: number): Point => [x + swing(i, 2) * 0.02, c.stalks + swing(i, 3) * c.ragged, z(i), c.topShade + swing(i, 4) * 0.14];
  for (let i = 0; i < clumps; i++) {
    const [a, b] = [top(i), top(i + 1)];
    for (const side of [-1, 1]) {
      const [p, q] = [foot(i, side), foot(i + 1, side)];
      if (side > 0) addTriangles(out, [side * 0.5, 0], [p, b, q], [p, a, b]);
      else addTriangles(out, [side * 0.5, 0], [p, q, b], [p, b, a]);
    }
    for (let e = 0; e < c.ears; e++) {
      const k = 10 + e * 6;
      const ez = Math.min(z1 - 0.03, Math.max(z0 + 0.03, z(i + (e + 0.5) / c.ears) + swing(i, k) * 0.03));
      const ex = x + swing(i, k + 1) * 0.06;
      const base = c.stalks - 0.1 + random(i, k + 2) * 0.16;
      addEar(out, ex, base, ez, swing(i, k + 3), swing(i, k + 4), c.earShade + swing(i, k + 5) * 0.22);
    }
  }
}

/** A slim three-sided ear with its foot, hidden among the stalks, at (x, y, z), nodding by `leanX` and `leanZ` (-1..1). */
function addEar(out: Triangles, x: number, y: number, z: number, leanX: number, leanZ: number, shade: number): void {
  const { earWidth: w, earLength } = WHEAT_CONFIG;
  const height = Math.min(earLength, 1 - y);
  const tip: Point = [x + leanX * 0.03, y + height, z + leanZ * 0.03, shade];
  const ring = [0, 1, 2].map((i): Point => {
    const angle = (i * 2 * Math.PI) / 3 + leanX * 2;
    return [x + Math.sin(angle) * w, y + height * 0.12, z + Math.cos(angle) * w, shade * 0.7];
  });
  for (let i = 0; i < 3; i++) {
    const [a, b] = [ring[i], ring[(i + 1) % 3]];
    addTriangles(out, [(a[0] + b[0] - 2 * x) / (4 * w), (a[2] + b[2] - 2 * z) / (4 * w)], [a, b, tip]);
  }
}

/** Adds triangles lit as if they faced the sky, tilted by `tilt` (x, z), which keeps the shaded side of a field soft. */
function addTriangles(out: Triangles, tilt: readonly [number, number], ...triangles: ReadonlyArray<readonly [Point, Point, Point]>): void {
  const length = Math.hypot(tilt[0], 1, tilt[1]);
  for (const [x, y, z, shade] of triangles.flat()) {
    out.positions.push(x, y, z);
    out.normals.push(tilt[0] / length, 1 / length, tilt[1] / length);
    out.shades.push(shade);
  }
}

/** The clock shared by the wheat of one world: seconds of wind so far. */
export interface WindClock {
  value: number;
}

/** A new wheat material whose `color` is the crop's colour, swaying by the shared `wind`. */
export function wheatMaterial(wind: WindClock): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader): void => {
    shader.uniforms.wind = wind;
    // Gusts roll over the field; only what stands high moves, and stubble (a nearly flat model) hardly at all.
    shader.vertexShader = 'uniform float wind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 field = (modelMatrix * vec4(position, 1.0)).xyz;
      float tall = length(modelMatrix[1].xyz) * position.y * position.y;
      float gust = sin(wind * 1.6 - field.x * 1.7 - field.z * 0.8) + 0.45 * sin(wind * 3.7 + field.z * 5.0 + field.x * 3.0);
      transformed.x += ${(WHEAT_CONFIG.sway / 0.6).toFixed(4)} * tall * gust;
      transformed.z += ${(WHEAT_CONFIG.sway / 1.4).toFixed(4)} * tall * gust;`);
  };
  material.customProgramCacheKey = (): string => 'wheat';
  return material;
}
