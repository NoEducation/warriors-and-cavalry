// What research adds to a Wheat farm: a row of beans and a compost heap, then a wheeled plough and a full granary.
import * as THREE from 'three';
import { hash2 } from '../../../sim/rng';
import { roughBox } from '../rough-geometry';
import { addSack } from '../rough-props';
import { addBoardGable } from '../rough-roof';
import { addHewnBeam } from '../rough-timber';
import { shadeVariant } from '../shade-variant';
import type { ShapeBuilder } from '../shape-builder';
import { type BoxSpec, SHAPE_COLORS as C } from '../shape-parts';
import { addWheel } from '../yard-props';

const SALT = 0x7b3;
const LEAF = 0x4f6b2c;
/** The strip outside the east fence the beans climb in. */
const BEANS = { x: 3.88, from: 0.3, to: 3.75, poles: 12 } as const;

/** Crop rotation: beans climbing poles outside the east fence, and a dark compost heap behind boards by the gate. */
export function addBeanRow(shape: ShapeBuilder, soil: number): void {
  const { x, from, to, poles } = BEANS;
  shape.addBox({ x0: x - 0.1, x1: x + 0.1, z0: from - 0.1, z1: to + 0.1, y0: 0, y1: soil + 0.03 }, C.mud);
  for (let i = 0; i < poles; i++) {
    const z = from + ((to - from) * i) / (poles - 1);
    const top = 0.62 + 0.12 * hash2(SALT, i, 0);
    addHewnBeam(shape, [x, soil, z], [x, soil + top, z], 0.022, SALT + i, C.wattle);
    for (let k = 0; k < 4; k++) {
      const leaf = new THREE.IcosahedronGeometry(0.075 - 0.008 * k).scale(0.9, 1.1, 1.1).rotateY(i + k);
      shape.add(leaf.translate(x + 0.016 * (k % 2 ? 1 : -1), soil + 0.1 + k * 0.15, z + 0.03 * (hash2(SALT, i, k) - 0.5)), shadeVariant(LEAF, SALT, i * 4 + k, 0.35), LEAF);
    }
  }
  const heap = new THREE.IcosahedronGeometry(0.17, 1).scale(1.4, 0.8, 0.9);
  shape.add(heap.translate(1.42, soil + 0.02, 3.88 - 0.08), C.rottenThatch, C.mud);
  for (const [i, side] of [1.14, 1.68].entries()) shape.add(roughBox({ x0: side, x1: side + 0.03, z0: 3.62, z1: 3.97, y0: 0, y1: 0.2 }, 0.01, SALT + 40 + i), C.oldBoard);
}

/** The heavy plough: a wheeled plough with an iron share before the gate, and a boarded granary on staddle stones. */
export function addPloughYard(shape: ShapeBuilder, soil: number): void {
  let salt = SALT + 60;
  const [z, y] = [3.86, soil + 0.16];
  addHewnBeam(shape, [2.4, y, z], [3.1, y + 0.05, z], 0.05, salt++, C.logs);
  addHewnBeam(shape, [2.48, soil, z], [2.3, soil + 0.42, z + 0.07], 0.03, salt++);
  addHewnBeam(shape, [2.48, soil, z], [2.3, soil + 0.42, z - 0.07], 0.03, salt++);
  shape.add(new THREE.ConeGeometry(0.07, 0.3, 4).rotateZ(-Math.PI / 2 - 0.35).translate(2.62, soil + 0.05, z), C.steel);
  addHewnBeam(shape, [2.78, y, z], [2.74, soil - 0.02, z], 0.03, salt++, C.steel, C.steel);
  for (const side of [-0.09, 0.09]) addWheel(shape, 3.06, soil + 0.13, z + side, 0.13, 'z', salt++);

  const store: BoxSpec = { x0: 1.68, x1: 2.08, z0: 0.4, z1: 0.85, y0: 0.28, y1: 0.82 };
  for (const x of [store.x0 + 0.08, store.x1 - 0.08]) {
    for (const at of [store.z0 + 0.07, store.z1 - 0.07]) {
      shape.add(new THREE.CylinderGeometry(0.045, 0.07, 0.2, 7).translate(x, 0.12, at), C.dressedStone);
      shape.add(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 8).translate(x, 0.24, at), C.stone);
    }
  }
  for (let i = 0; i < 5; i++) {
    const y0 = store.y0 + i * 0.108;
    shape.add(roughBox({ ...store, y0, y1: y0 + 0.103 }, 0.012, salt++), shadeVariant(C.oldBoard, SALT, i, 0.2), C.oldBoard);
  }
  shape.addBox({ x0: 1.78, x1: 1.98, z0: 0.845, z1: 0.87, y0: 0.34, y1: 0.72 }, C.door);
  addBoardGable(shape, store, 0.34, 0.1, SALT + 100);
  for (const [i, x] of [1.7, 1.86, 2.04].entries()) addSack(shape, x, 1.0, soil, 0.08, SALT + 90 + i);
}
