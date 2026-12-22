// The two plants of the meadows: a tuft of bent grass blades and a sprig of small flowers. Both stand on y = 0, about
// one unit tall; instances scale them. Vertex colours are brightness, multiplied by the colour of each instance.
import * as THREE from 'three';
import { hash2 } from '../../sim/rng';

/** Shape tuning, in shares of a tuft's height. */
const TUFT = Object.freeze({ blades: 5, spread: 0.5, width: 0.08, lean: 0.62, footShade: 0.5, midShade: 0.92, tipShade: 1.35 });
const SPRIG = Object.freeze({ flowers: 3, petals: 5, spread: 1.1, head: 0.13 });
const SALT = 0x97a5;

/** Triangles gathered so far, each vertex with the brightness of its three colour channels. */
interface Plant {
  readonly positions: number[];
  readonly colors: number[];
}
type Shade = readonly [number, number, number];

function add(plant: Plant, points: ReadonlyArray<readonly [THREE.Vector3, Shade]>): void {
  for (const [p, shade] of points) {
    plant.positions.push(p.x, p.y, p.z);
    plant.colors.push(...shade);
  }
}

/** Every vertex is lit as if it faced the sky, like the ground it grows from, so the meadow has one tone. */
function finish(plant: Plant): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(plant.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(plant.positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(plant.colors, 3));
  return geometry;
}

/** One tuft: blades fanning out from a point, each bending over at the tip. The caller owns and disposes it. */
export function tuftGeometry(): THREE.BufferGeometry {
  const plant: Plant = { positions: [], colors: [] };
  const grey = (s: number): Shade => [s, s, s * 0.92];
  for (let i = 0; i < TUFT.blades; i++) {
    const random = (k: number): number => hash2(SALT, i, k);
    const angle = ((i + 0.7 * random(0)) * 2 * Math.PI) / TUFT.blades;
    const out = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    const side = new THREE.Vector3(out.z, 0, -out.x).multiplyScalar((TUFT.width * (0.8 + 0.4 * random(1))) / 2);
    const root = out.clone().multiplyScalar(TUFT.spread * random(2));
    const height = 0.6 + 0.4 * random(3);
    const lean = TUFT.lean * (0.35 + 0.65 * random(4));
    const mid = root.clone().addScaledVector(out, lean * 0.3).setY(height * 0.58);
    const tip = root.clone().addScaledVector(out, lean).setY(height);
    const [a, b] = [root.clone().sub(side), root.clone().add(side)];
    const [c, d] = [mid.clone().addScaledVector(side, -0.8), mid.clone().addScaledVector(side, 0.8)];
    const [foot, middle, top] = [grey(TUFT.footShade), grey(TUFT.midShade), grey(TUFT.tipShade)];
    add(plant, [[a, foot], [b, foot], [c, middle], [c, middle], [b, foot], [d, middle], [c, middle], [d, middle], [tip, top]]);
  }
  return finish(plant);
}

/** One sprig: a few thin stems, each with a small open flower facing the sky. The caller owns and disposes it. */
export function sprigGeometry(): THREE.BufferGeometry {
  const plant: Plant = { positions: [], colors: [] };
  const stem: Shade = [0.26, 0.3, 0.12];
  for (let i = 0; i < SPRIG.flowers; i++) {
    const random = (k: number): number => hash2(SALT + 1, i, k);
    const angle = ((i + random(0)) * 2 * Math.PI) / SPRIG.flowers;
    const root = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(SPRIG.spread * (0.3 + 0.7 * random(1)));
    const top = root.clone().multiplyScalar(1.15).setY(0.7 + 0.3 * random(2));
    for (const wide of [new THREE.Vector3(0.018, 0, 0), new THREE.Vector3(0, 0, 0.018)]) {
      add(plant, [[root.clone().sub(wide), stem], [root.clone().add(wide), stem], [top, stem]]);
    }
    for (let k = 0; k < SPRIG.petals; k++) {
      const at = (turn: number, reach: number, lift: number): THREE.Vector3 => {
        const a = ((k + turn) * 2 * Math.PI) / SPRIG.petals;
        return top.clone().add(new THREE.Vector3(Math.sin(a) * reach, lift, Math.cos(a) * reach));
      };
      const pale: Shade = [1, 1, 1];
      add(plant, [[top, [0.75, 0.6, 0.2]], [at(-0.38, SPRIG.head, 0.05), pale], [at(0.38, SPRIG.head, 0.05), pale]]);
    }
  }
  return finish(plant);
}
