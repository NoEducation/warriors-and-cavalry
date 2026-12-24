// What the great bellows add to a Blacksmith and an Armourer: a tall chimney and a pair of bellows by the west wall.
import * as THREE from 'three';
import { roughBox } from '../rough-geometry';
import { addMasonry } from '../rough-masonry';
import { addHewnBeam } from '../rough-timber';
import type { ShapeBuilder } from '../shape-builder';
import { type BoxSpec, SHAPE_COLORS as C } from '../shape-parts';

/** A stone chimney filling `stack`, with a dressed cap and a glow of the fire in its mouth. */
export function addTallChimney(shape: ShapeBuilder, stack: BoxSpec, salt: number): void {
  addMasonry(shape, stack, { salt, courseHeight: 0.16, stoneLength: 0.17, proud: 0.03 });
  const { x0, x1, z0, z1, y1 } = stack;
  shape.add(roughBox({ x0: x0 - 0.05, x1: x1 + 0.05, z0: z0 - 0.05, z1: z1 + 0.05, y0: y1, y1: y1 + 0.08 }, 0.02, salt + 90), C.dressedStone);
  shape.addBox({ x0: x0 + 0.06, x1: x1 - 0.06, z0: z0 + 0.06, z1: z1 - 0.06, y0: y1, y1: y1 + 0.086 }, C.ember);
}

/** Two leather bellows one above the other in a frame, their noses to the back, worked by a long lever. */
export function addGreatBellows(shape: ShapeBuilder, x: number, z: number, salt: number): void {
  for (const y of [0.2, 0.46]) {
    const bag = new THREE.CylinderGeometry(0.03, 0.17, 0.5, 8).scale(0.62, 1, 0.7).rotateX(-Math.PI / 2);
    shape.add(bag.translate(x, y, z), C.rope, C.linen);
    for (const k of [0.02, 0.12, 0.2]) {
      const band = new THREE.CylinderGeometry(0.17 * (0.6 + k * 1.7), 0.17 * (0.62 + k * 1.7), 0.025, 8).scale(0.68, 1, 0.76).rotateX(-Math.PI / 2);
      shape.add(band.translate(x, y, z + k), C.door);
    }
  }
  for (const end of [-0.18, 0.27]) addHewnBeam(shape, [x, 0, z + end], [x, 0.74, z + end], 0.04, salt + Math.round(end * 100));
  addHewnBeam(shape, [x, 0.78, z - 0.22], [x, 0.66, z + 0.5], 0.04, salt + 50, C.logs);
  addHewnBeam(shape, [x, 0.4, z + 0.47], [x, 0.67, z + 0.47], 0.018, salt + 51, C.rope, C.rope);
}
