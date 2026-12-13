// The low-poly rocks that mark mine ground: a pale limestone boulder for quarry ground and a dark lump of ironstone with
// rust-red faces for iron ore. Each is one unit-sized, flat-shaded geometry with a colour per face.
import * as THREE from 'three';
import { hash2 } from '../sim/rng';

/** How one kind of rock looks: its face colours, how many of its faces take the second one, and its squash. */
export interface RockLook {
  readonly color: number;
  readonly accent: number;
  /** Share of faces painted in `accent`. */
  readonly accentShare: number;
  /** Height of the rock relative to its width. */
  readonly squash: number;
  /** How far each corner of the rock is pushed in or out, relative to its size. */
  readonly roughness: number;
  readonly salt: number;
}

/**
 * Makes a rock of radius 1 resting on y = 0, its corners jittered and its faces coloured as `look` says. Non-indexed,
 * with flat face normals and a `color` attribute; the caller owns and disposes it.
 */
export function rockGeometry(look: RockLook): THREE.BufferGeometry {
  const base = new THREE.IcosahedronGeometry(1, 0);
  const positions = base.getAttribute('position');
  // Corners shared by several faces must move alike, so jitter by the corner's position, not its index.
  const key = (v: THREE.Vector3): number => Math.round(v.x * 97) * 7919 + Math.round(v.y * 97) * 131 + Math.round(v.z * 97);
  const v = new THREE.Vector3();
  for (let i = 0; i < positions.count; i++) {
    v.fromBufferAttribute(positions, i);
    const k = key(v);
    const push = 1 + look.roughness * 2 * (hash2(look.salt, k, 1) - 0.5);
    v.multiplyScalar(push);
    // Flatten the underside a little more than the top, so the rock sits on the ground.
    v.y = v.y < 0 ? v.y * 0.35 : v.y;
    positions.setXYZ(i, v.x, v.y * look.squash + 0.2 * look.squash, v.z);
  }
  base.deleteAttribute('normal');
  base.deleteAttribute('uv');
  const colors = new Float32Array(positions.count * 3);
  const main = new THREE.Color(look.color);
  const accent = new THREE.Color(look.accent);
  for (let face = 0; face < positions.count / 3; face++) {
    const color = hash2(look.salt, face, 2) < look.accentShare ? accent : main;
    for (let k = 0; k < 3; k++) color.toArray(colors, (face * 3 + k) * 3);
  }
  base.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  base.computeVertexNormals();
  return base;
}
