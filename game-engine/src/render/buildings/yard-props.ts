// Working gear of the yards: pointed stakes, ladders, plank wheels, handcarts, loose rocks and stacked logs.
import * as THREE from 'three';
import { jitter, roughBox, type Vec3 } from './rough-geometry';
import { addHewnBeam } from './rough-timber';
import { shadeVariant } from './shade-variant';
import type { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** Adds an upright round stake at (x, z) from `floor` to `top`, sharpened to a point when `pointed`. */
export function addStake(shape: ShapeBuilder, x: number, z: number, floor: number, top: number, radius: number, salt: number, pointed = true): void {
  const tip = pointed ? radius * 2.4 : 0.01;
  const color = shadeVariant(SHAPE_COLORS.oldWood, salt, 0, 0.24);
  const turn = jitter(salt, 1, 1);
  const shaft = new THREE.CylinderGeometry(radius * 0.92, radius, top - tip - floor, 5, 1, true).rotateY(turn);
  shape.add(shaft.translate(x, (floor + top - tip) / 2, z), color, SHAPE_COLORS.oldWood);
  const point = new THREE.ConeGeometry(radius * 0.92, tip, 5, 1, true).rotateY(turn);
  shape.add(point.translate(x, top - tip / 2, z), pointed ? SHAPE_COLORS.wattle : color, SHAPE_COLORS.oldWood);
}

/** Adds a ladder of width `width` along x, from `foot` to `head` (the middles of its ends). */
export function addLadder(shape: ShapeBuilder, foot: Vec3, head: Vec3, width: number, salt: number): void {
  for (const side of [-1, 1]) {
    const dx = (side * width) / 2;
    addHewnBeam(shape, [foot[0] + dx, foot[1], foot[2]], [head[0] + dx, head[1], head[2]], 0.035, salt + side);
  }
  const rungs = Math.max(2, Math.floor((head[1] - foot[1]) / 0.16));
  for (let i = 0; i < rungs; i++) {
    const t = (i + 0.6) / rungs;
    const [x, y, z] = [0, 1, 2].map((k) => foot[k] + (head[k] - foot[k]) * t);
    const rung = { x0: x - width / 2 - 0.02, x1: x + width / 2 + 0.02, z0: z - 0.012, z1: z + 0.012, y0: y - 0.012, y1: y + 0.012 };
    shape.add(roughBox(rung, 0.004, salt + 10 + i), SHAPE_COLORS.wattle, SHAPE_COLORS.oldWood);
  }
}

/** Adds a solid plank wheel of radius `r` centred on (x, y, z), its axle along `axis`, with battens and a hub. */
export function addWheel(shape: ShapeBuilder, x: number, y: number, z: number, r: number, axis: 'x' | 'z', salt: number): void {
  const stand = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => {
    geometry.rotateX(Math.PI / 2); // axle along z
    if (axis === 'x') geometry.rotateY(Math.PI / 2);
    return geometry.translate(x, y, z);
  };
  const width = r * 0.24;
  shape.add(stand(new THREE.CylinderGeometry(r, r, width, 10)), shadeVariant(SHAPE_COLORS.oldWood, salt, 0, 0.2), SHAPE_COLORS.oldWood);
  shape.add(stand(new THREE.CylinderGeometry(r * 0.22, r * 0.22, width * 2.2, 6)), SHAPE_COLORS.door);
  for (const offset of [-0.45, 0.45]) {
    shape.add(stand(new THREE.BoxGeometry(r * 1.6, width * 1.5, r * 0.16).translate(0, 0, offset * r)), SHAPE_COLORS.logs);
  }
}

/** Adds a two-wheeled handcart along x with its bed's corner at (x, z), its handles reaching west; the caller loads it. */
export function addHandcart(shape: ShapeBuilder, x: number, z: number, floor: number, salt: number): BoxSpec {
  const bed: BoxSpec = { x0: x, x1: x + 0.52, z0: z, z1: z + 0.32, y0: floor + 0.16, y1: floor + 0.2 };
  shape.add(roughBox(bed, 0.01, salt), SHAPE_COLORS.oldWood);
  for (const [k, side] of [bed.z0, bed.z1 - 0.03].entries()) {
    shape.add(roughBox({ ...bed, z0: side, z1: side + 0.03, y0: bed.y1, y1: bed.y1 + 0.09 }, 0.008, salt + 1 + k), SHAPE_COLORS.oldBoard);
    addHewnBeam(shape, [bed.x0 + 0.1, bed.y0 - 0.01, side + 0.015], [bed.x0 - 0.24, bed.y0 + 0.02, side + 0.015], 0.03, salt + 5 + k);
  }
  addWheel(shape, x + 0.3, floor + 0.14, bed.z0 - 0.035, 0.14, 'z', salt + 8);
  addWheel(shape, x + 0.3, floor + 0.14, bed.z1 + 0.035, 0.14, 'z', salt + 9);
  return bed;
}

/** Adds a craggy lump of rock of about radius `r` centred on (x, y, z). */
export function addRock(shape: ShapeBuilder, x: number, y: number, z: number, r: number, color: number, salt: number, base = color): void {
  const rock = new THREE.IcosahedronGeometry(r);
  rock.scale(1 + jitter(salt, 1, 0.25), 0.85 + jitter(salt, 2, 0.2), 1 + jitter(salt, 3, 0.25));
  rock.rotateY(jitter(salt, 4, 3)).rotateX(jitter(salt, 5, 0.5));
  shape.add(rock.translate(x, y, z), shadeVariant(color, salt, 6, 0.2), base);
}
