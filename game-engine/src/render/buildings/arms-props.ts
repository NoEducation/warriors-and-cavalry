// Arms and drill gear of the 12th and 13th centuries: kite shields, spears on a rack, a mail shirt on a stand, a straw
// target, a pell to strike at, and an iron fire basket.
import * as THREE from 'three';
import { type FaceFrame, facetGeometry, jitter, roughBox } from './rough-geometry';
import { slab } from './rough-openings';
import { addHewnBeam } from './rough-timber';
import type { ShapeBuilder } from './shape-builder';
import { SHAPE_COLORS } from './shape-parts';
import { addStake } from './yard-props';

/** Adds a kite shield hung on a face, its top at height `top`, painted `field` with a stripe of `stripe` and a boss. */
export function addKiteShield(shape: ShapeBuilder, frame: FaceFrame, along: number, top: number, size: number, field: number, stripe: number): void {
  const w = size * 0.3;
  const ring = [[0, -size], [w * 0.75, -size * 0.5], [w, -size * 0.18], [w * 0.6, 0], [-w * 0.6, 0], [-w, -size * 0.18], [-w * 0.75, -size * 0.5]]
    .map(([a, y]) => [along + a, top + y] as const);
  shape.add(facetGeometry(slab(frame, ring, 0.035)), field);
  const band = [[-w * 0.22, -size * 0.76], [w * 0.22, -size * 0.76], [w * 0.22, 0], [-w * 0.22, 0]].map(([a, y]) => [along + a, top + y] as const);
  shape.add(facetGeometry(slab(frame, band, 0.041)), stripe);
  const [x, y, z] = frame.point(along, top - size * 0.3, 0.045);
  shape.add(new THREE.IcosahedronGeometry(size * 0.07).translate(x, y, z), SHAPE_COLORS.steel);
}

/** Adds a spear standing from (x, z) on `floor`, leaning by `lean` to the north, `length` long. */
export function addSpear(shape: ShapeBuilder, x: number, z: number, floor: number, length: number, lean: number, salt: number): void {
  const [dx, tip] = [jitter(salt, 0, 0.03), floor + length];
  addHewnBeam(shape, [x, floor, z], [x + dx, tip, z - lean], 0.024, salt, SHAPE_COLORS.wattle);
  shape.add(new THREE.ConeGeometry(0.026, 0.13, 4).translate(x + dx, tip + 0.06, z - lean), SHAPE_COLORS.steel);
}

/** Adds a rail on two posts along x with `count` spears leaning on it. */
export function addSpearRack(shape: ShapeBuilder, x: number, z: number, floor: number, width: number, count: number, salt: number): void {
  for (const post of [x, x + width]) addHewnBeam(shape, [post, floor, z], [post, floor + 0.46, z], 0.055, salt + Math.round(post * 9));
  addHewnBeam(shape, [x - 0.06, floor + 0.42, z], [x + width + 0.06, floor + 0.42, z], 0.045, salt + 1);
  for (let i = 0; i < count; i++) addSpear(shape, x + ((i + 0.5) * width) / count, z + 0.12, floor, 0.86, 0.2, salt + 20 + i);
}

/** Adds a mail shirt and a conical helmet on a wooden cross at (x, z). */
export function addArmourStand(shape: ShapeBuilder, x: number, z: number, floor: number, salt: number): void {
  addHewnBeam(shape, [x, floor, z], [x, floor + 0.66, z], 0.045, salt);
  addHewnBeam(shape, [x - 0.17, floor + 0.53, z], [x + 0.17, floor + 0.53, z], 0.04, salt + 1);
  const body = new THREE.CylinderGeometry(0.105, 0.135, 0.34, 7).scale(1, 1, 0.65);
  shape.add(body.translate(x, floor + 0.38, z), SHAPE_COLORS.darkSteel);
  for (const side of [-1, 1]) {
    const sleeve = new THREE.CylinderGeometry(0.04, 0.055, 0.15, 6).rotateZ(side * 1.1);
    shape.add(sleeve.translate(x + side * 0.14, floor + 0.49, z), SHAPE_COLORS.darkSteel);
  }
  shape.add(new THREE.CylinderGeometry(0.066, 0.07, 0.07, 8).translate(x, floor + 0.67, z), SHAPE_COLORS.steel);
  shape.add(new THREE.ConeGeometry(0.066, 0.11, 8).translate(x, floor + 0.76, z), SHAPE_COLORS.steel);
}

/** Adds a round straw target facing south on a leaning trestle at (x, z). */
export function addTarget(shape: ShapeBuilder, x: number, z: number, floor: number, salt: number): void {
  for (const side of [-1, 1]) addHewnBeam(shape, [x + side * 0.17, floor, z + 0.04], [x + side * 0.06, floor + 0.74, z - 0.03], 0.04, salt + side);
  addHewnBeam(shape, [x, floor, z - 0.24], [x, floor + 0.7, z - 0.03], 0.04, salt + 5);
  for (const [r, depth, color] of [[0.21, 0.08, SHAPE_COLORS.straw], [0.13, 0.095, SHAPE_COLORS.daub], [0.055, 0.11, SHAPE_COLORS.banner]] as const) {
    shape.add(new THREE.CylinderGeometry(r, r, depth, 10).rotateX(Math.PI / 2).translate(x, floor + 0.46, z + 0.04), color);
  }
}

/** Adds a pell: a hacked post with a cross arm and an old shield, for sword practice. */
export function addPell(shape: ShapeBuilder, x: number, z: number, floor: number, salt: number): void {
  addStake(shape, x, z, floor, floor + 0.7, 0.05, salt, false);
  addHewnBeam(shape, [x - 0.18, floor + 0.5, z], [x + 0.18, floor + 0.52, z], 0.04, salt + 1);
  shape.add(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 8).rotateX(Math.PI / 2).translate(x - 0.13, floor + 0.48, z + 0.04), SHAPE_COLORS.oldBoard);
  shape.add(new THREE.CylinderGeometry(0.066, 0.066, 0.16, 7).translate(x, floor + 0.6, z), SHAPE_COLORS.rope);
}

/** Adds an iron fire basket on three legs at (x, z), its coals glowing. */
export function addFireBasket(shape: ShapeBuilder, x: number, z: number, floor: number, salt: number): void {
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    addHewnBeam(shape, [x + dx * 0.11, floor, z + dz * 0.11], [x + dx * 0.07, floor + 0.36, z + dz * 0.07], 0.022, salt + i, SHAPE_COLORS.iron, SHAPE_COLORS.iron);
  }
  shape.add(new THREE.CylinderGeometry(0.105, 0.07, 0.12, 7).translate(x, floor + 0.3, z), SHAPE_COLORS.iron);
  shape.add(new THREE.ConeGeometry(0.085, 0.09, 6).translate(x, floor + 0.4, z), SHAPE_COLORS.ember);
  shape.add(roughBox({ x0: x - 0.05, x1: x + 0.04, z0: z - 0.03, z1: z + 0.05, y0: floor + 0.35, y1: floor + 0.42 }, 0.02, salt), SHAPE_COLORS.logs);
}
