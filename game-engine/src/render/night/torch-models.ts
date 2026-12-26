// The torch models: a bracket on a wall, a post in the ground, and the flame. Origin: where the torch meets the wall, or
// the top of the post; +z points away from the wall.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Where the flame stands from the model's origin: `out` from the wall and `up`. */
export const FLAME_AT = Object.freeze({
  wall: Object.freeze({ out: 0.17, up: 0.2 }),
  post: Object.freeze({ out: 0, up: 0.1 }),
});

const WOOD = 0x4a3826;
const IRON = 0x2b2927;

/** A torch leaning out of an iron ring on the wall. */
export function bracketGeometry(): THREE.BufferGeometry {
  const { out, up } = FLAME_AT.wall;
  const stick = new THREE.CylinderGeometry(0.028, 0.018, 0.34, 5).rotateX(0.62).translate(0, up / 2 - 0.03, out / 2 + 0.01);
  const ring = new THREE.BoxGeometry(0.09, 0.04, 0.12).translate(0, 0.02, 0.05);
  const cup = new THREE.CylinderGeometry(0.055, 0.03, 0.07, 6).translate(0, up - 0.02, out);
  return merged([[stick, WOOD], [ring, IRON], [cup, IRON]]);
}

/** A fire basket on a post `height` tall, its foot sunk well into sloping ground. */
export function postGeometry(height: number): THREE.BufferGeometry {
  const foot = 0.6;
  const pole = new THREE.CylinderGeometry(0.03, 0.045, height + foot, 5).translate(0, (height + foot) / 2 - height - foot, 0);
  const basket = new THREE.CylinderGeometry(0.095, 0.045, 0.12, 6).translate(0, 0.04, 0);
  return merged([[pole, WOOD], [basket, IRON]]);
}

/** A flame 1 tall on its foot: an orange tongue round a pale yellow heart. */
export function flameGeometry(): THREE.BufferGeometry {
  const tongue = new THREE.ConeGeometry(0.27, 1, 5).translate(0, 0.5, 0);
  const belly = new THREE.ConeGeometry(0.27, 0.22, 5).rotateX(Math.PI).translate(0, -0.11, 0);
  const heart = new THREE.ConeGeometry(0.2, 0.62, 4).rotateY(0.6).translate(0.09, 0.27, 0.09);
  return merged([[tongue, 0xff8a2a], [belly, 0xffb84d], [heart, 0xffe9a0]]);
}

function merged(parts: ReadonlyArray<readonly [THREE.BufferGeometry, number]>): THREE.BufferGeometry {
  const color = new THREE.Color();
  const pieces = parts.map(([part, hex]) => {
    const piece = part.toNonIndexed();
    part.dispose();
    piece.deleteAttribute('uv');
    color.set(hex);
    const count = piece.getAttribute('position').count;
    piece.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => color.toArray()).flat(), 3));
    return piece;
  });
  const whole = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return whole;
}
