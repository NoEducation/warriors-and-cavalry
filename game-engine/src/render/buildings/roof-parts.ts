// A prism along x: the solid of a vaulted passage or any other shape with one cross-section.
import * as THREE from 'three';

/** A (z, y) point of a cross-section. */
export type ProfilePoint = readonly [number, number];

/** A new prism along x from `x0` to `x1` whose cross-section is the (z, y) `profile`, lifted to base height `y`. */
export function prism(x0: number, x1: number, profile: readonly ProfilePoint[], y: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Shape x becomes -z after the turn below, so it is negated here to keep +z as +z.
  profile.forEach(([z, py], i) => (i === 0 ? shape.moveTo(-z, py) : shape.lineTo(-z, py)));
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0, bevelEnabled: false });
  geometry.rotateY(Math.PI / 2); // shape x -> -z, extrusion z -> x
  return geometry.translate(x0, y, 0);
}
