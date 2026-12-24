// What research adds to a Woodcutter's hut: a grindstone and cut boards for sharp axes, then a roofed saw stand.
import * as THREE from 'three';
import { roughBox } from '../rough-geometry';
import { addBoardSlope } from '../rough-roof';
import { addHewnBeam } from '../rough-timber';
import { shadeVariant } from '../shade-variant';
import type { ShapeBuilder } from '../shape-builder';
import { SHAPE_COLORS as C } from '../shape-parts';
import { addWheel } from '../yard-props';

const YARD = 0.03;
const SALT = 0x6a1;

/** Sharp axes: a grindstone in its frame before the door, and a stack of pale fresh boards along the west wall. */
export function addAxeYard(shape: ShapeBuilder): void {
  const [x, y, z] = [0.27, 0.27, 1.4];
  shape.add(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 14).rotateZ(Math.PI / 2).translate(x, y, z), C.dressedStone);
  shape.add(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 6).rotateZ(Math.PI / 2).translate(x, y, z), C.iron);
  addHewnBeam(shape, [x - 0.13, y, z], [x + 0.14, y, z], 0.025, SALT, C.iron, C.iron);
  for (const [i, side] of [-0.08, 0.08].entries()) {
    for (const [k, foot] of [-0.13, 0.13].entries()) addHewnBeam(shape, [x + side, YARD, z + foot], [x + side, y + 0.02, z], 0.035, SALT + 1 + i * 2 + k);
  }
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 2; i++) {
      const [x0, y0] = [0.05 + i * 0.105, YARD + 0.03 + row * 0.05];
      shape.add(roughBox({ x0, x1: x0 + 0.095, z0: 0.38 + 0.02 * (row % 2), z1: 1.2, y0, y1: y0 + 0.04 }, 0.008, SALT + 10 + row * 2 + i), shadeVariant(C.linen, SALT, row * 2 + i, 0.25), C.oldBoard);
    }
  }
}

/** The sawpit: a roof on posts over the sawing trestle, with a long two-man saw standing in the log. */
export function addSawpit(shape: ShapeBuilder): void {
  let salt = SALT + 40;
  const [x0, x1, back, front] = [1.2, 1.9, 1.4, 1.93];
  for (const x of [x0, x1]) {
    addHewnBeam(shape, [x, 0, back], [x, 0.98, back], 0.06, salt++);
    addHewnBeam(shape, [x, 0, front], [x, 0.78, front], 0.06, salt++);
    addHewnBeam(shape, [x, 0.98, back], [x, 0.78, front], 0.05, salt++);
  }
  for (const [y, z] of [[0.98, back], [0.78, front]]) addHewnBeam(shape, [x0 - 0.05, y, z], [x1 + 0.05, y, z], 0.05, salt++);
  addBoardSlope(shape, { x0: x0 - 0.08, x1: x1 + 0.06, low: [front + 0.04, 0.8], high: [back - 0.06, 1.05] }, SALT + 60);
  shape.add(roughBox({ x0: 1.5, x1: 1.515, z0: 1.665, z1: 1.755, y0: 0.08, y1: 0.68 }, 0.002, salt++), C.steel);
  for (const y of [0.09, 0.67]) addHewnBeam(shape, [1.507, y, 1.62], [1.507, y, 1.8], 0.03, salt++, C.logs);
  addWheel(shape, 1.94, 0.17, 1.2, 0.15, 'x', SALT + 80);
}
