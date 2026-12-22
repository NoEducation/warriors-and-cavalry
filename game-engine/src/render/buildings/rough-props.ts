// Yard clutter of the 12th and 13th centuries: staved barrels, wicker baskets, split firewood and trodden straw.
import * as THREE from 'three';
import { facetGeometry, jitter, roughBox, type Vec3 } from './rough-geometry';
import { shadeVariant } from './shade-variant';
import type { ShapeBuilder } from './shape-builder';
import { SHAPE_COLORS } from './shape-parts';

/** A band of a round prop: from radius `r0` at height `y0` to `r1` at `y1`. */
function band(x: number, z: number, r0: number, r1: number, y0: number, y1: number, sides = 8): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r1, r0, y1 - y0, sides, 1, true).translate(x, (y0 + y1) / 2, z);
}

/** Adds a staved barrel of radius `r` standing on `floor` at (x, z), with withy hoops and a sunk lid. */
export function addBarrel(shape: ShapeBuilder, x: number, z: number, floor: number, r: number, salt: number): void {
  const h = r * 2.5;
  const wood = shadeVariant(SHAPE_COLORS.oldWood, salt, 0, 0.15);
  shape.add(band(x, z, r * 0.84, r, floor, floor + h * 0.5), wood, SHAPE_COLORS.oldWood);
  shape.add(band(x, z, r, r * 0.84, floor + h * 0.5, floor + h), wood, SHAPE_COLORS.oldWood);
  shape.add(new THREE.CircleGeometry(r * 0.84, 8).rotateX(-Math.PI / 2).translate(x, floor + h * 0.95, z), SHAPE_COLORS.door);
  for (const share of [0.2, 0.74]) shape.add(band(x, z, r * 0.98, r * 1.0, floor + h * share, floor + h * (share + 0.07)), SHAPE_COLORS.iron);
}

/** Adds a wicker basket of radius `r` on `floor` at (x, z), heaped with something of colour `load`. */
export function addBasket(shape: ShapeBuilder, x: number, z: number, floor: number, r: number, load: number, salt: number): void {
  for (let i = 0; i < 3; i++) {
    const grow = (k: number): number => r * (0.74 + 0.09 * k);
    shape.add(band(x, z, grow(i), grow(i + 1.3), floor + i * r * 0.4, floor + (i + 1) * r * 0.4), shadeVariant(SHAPE_COLORS.wattle, salt, i, 0.2));
  }
  shape.add(new THREE.ConeGeometry(r * 0.96, r * 0.5, 7).translate(x, floor + r * 1.3, z), load);
}

/** Adds a stack of split logs along z on `floor`, filling `width` x `length` from corner (x, z), `rows` high. */
export function addSplitLogs(shape: ShapeBuilder, x: number, z: number, floor: number, width: number, length: number, rows: number, salt: number): void {
  const side = 0.085;
  const across = Math.max(1, Math.floor(width / side));
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < across; i++) {
      const index = row * across + i;
      const [x0, y0] = [x + i * (width / across), floor + row * side * 0.86];
      const [z0, z1] = [z + Math.abs(jitter(salt, index, 0.03)), z + length - Math.abs(jitter(salt, index + 50, 0.03))];
      const flip = jitter(salt, index + 99, 1) > 0;
      const ends = (at: number): Vec3[] => flip
        ? [[x0, y0, at], [x0 + side, y0, at], [x0 + side * 0.5, y0 + side, at]]
        : [[x0, y0 + side, at], [x0 + side, y0 + side, at], [x0 + side * 0.5, y0, at]];
      const [a, b] = [ends(z0), ends(z1)];
      const behind: Vec3 = [x0 + side / 2, y0 + side / 2, (z0 + z1) / 2];
      const sides = a.map((p, k) => ({ corners: [p, a[(k + 1) % 3], b[(k + 1) % 3], b[k]], behind }));
      shape.add(facetGeometry([...sides, { corners: a, behind }, { corners: b, behind }]), shadeVariant(SHAPE_COLORS.logs, salt, index, 0.3), SHAPE_COLORS.logs);
    }
  }
}

/** Adds a tied, slumping grain sack about `r` in radius on `floor` at (x, z). */
export function addSack(shape: ShapeBuilder, x: number, z: number, floor: number, r: number, salt: number): void {
  const color = shadeVariant(SHAPE_COLORS.linen, salt, 0, 0.2);
  const body = new THREE.CylinderGeometry(r * 0.72, r, r * 1.7, 7, 2).rotateX(jitter(salt, 1, 0.12)).rotateZ(jitter(salt, 2, 0.12));
  shape.add(body.translate(x, floor + r * 0.85, z), color, SHAPE_COLORS.linen);
  shape.add(new THREE.ConeGeometry(r * 0.72, r * 0.4, 7, 1, true).translate(x, floor + r * 1.86, z), color, SHAPE_COLORS.linen);
  shape.add(new THREE.CylinderGeometry(r * 0.42, r * 0.2, r * 0.36, 6).translate(x, floor + r * 2.1, z), color, SHAPE_COLORS.linen);
}

/** Adds flat wisps of straw and flecks of mud scattered over `width` x `depth` of ground from corner (x, z). */
export function addLitter(shape: ShapeBuilder, x: number, z: number, floor: number, width: number, depth: number, count: number, salt: number): void {
  for (let i = 0; i < count; i++) {
    const cx = x + width * (0.5 + jitter(salt, i, 0.5));
    const cz = z + depth * (0.5 + jitter(salt, i + 100, 0.5));
    const [w, d] = i % 3 === 0 ? [0.07, 0.05] : [0.09, 0.014];
    const spec = { x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, y0: floor, y1: floor + 0.008 };
    shape.add(roughBox(spec, 0.004, salt + i), i % 3 === 0 ? SHAPE_COLORS.dampDaub : SHAPE_COLORS.oldThatch, SHAPE_COLORS.daub);
  }
}
