// What research adds to a Quarry: a treadwheel hoist on top of the rock face, then a stone saw and finished ashlar.
import * as THREE from 'three';
import { roughBox } from '../rough-geometry';
import { addHewnBeam } from '../rough-timber';
import { shadeVariant } from '../shade-variant';
import type { ShapeBuilder } from '../shape-builder';
import { SHAPE_COLORS as C } from '../shape-parts';

const SALT = 0x8c5;
/** The treadwheel's hub, on the top step of the face, and its size. */
const WHEEL = { x: 1.62, y: 2.42, z: 0.55, radius: 0.36, half: 0.13, spokes: 10 } as const;

/** The stone hoist: a man-sized treadwheel beside a tall mast, whose jib lifts a block over the steps. */
export function addStoneHoist(shape: ShapeBuilder): void {
  const { x, y, z, radius, half, spokes } = WHEEL;
  let salt = SALT;
  for (let i = 0; i < spokes; i++) {
    const rim = (turn: number): readonly [number, number] => [x + radius * Math.cos((turn * 2 * Math.PI) / spokes), y + radius * Math.sin((turn * 2 * Math.PI) / spokes)];
    const [[ax, ay], [bx, by]] = [rim(i), rim(i + 1)];
    for (const side of [-half, half]) {
      addHewnBeam(shape, [ax, ay, z + side], [bx, by, z + side], 0.045, salt++, C.logs);
      if (i % 2 === 0) addHewnBeam(shape, [x, y, z + side], [ax, ay, z + side], 0.03, salt++);
    }
    addHewnBeam(shape, [ax, ay, z - half], [ax, ay, z + half], 0.04, salt++, C.oldBoard);
  }
  addHewnBeam(shape, [x, y, z - half - 0.1], [x, y, z + half + 0.1], 0.07, salt++, C.logs);
  for (const side of [-half - 0.08, half + 0.08]) {
    for (const foot of [-0.2, 0.2]) addHewnBeam(shape, [x + foot, 1.9, z + side], [x, y + 0.03, z + side], 0.05, salt++);
  }
  addHewnBeam(shape, [2.3, 1.85, z], [2.3, 3.2, z], 0.11, salt++, C.logs);
  addHewnBeam(shape, [2.3, 3.12, z - 0.28], [2.3, 3.24, 1.75], 0.09, salt++, C.logs);
  addHewnBeam(shape, [2.3, 2.6, z], [2.3, 3.16, 1.1], 0.06, salt++);
  for (const foot of [2.05, 2.62]) addHewnBeam(shape, [foot, 1.88, 0.3], [2.3, 2.7, z], 0.05, salt++);
  addHewnBeam(shape, [x, y + 0.05, z], [2.3, 3.08, z], 0.02, salt++, C.rope, C.rope);
  addHewnBeam(shape, [2.3, 1.95, 1.68], [2.3, 3.2, 1.68], 0.022, salt++, C.rope, C.rope);
  shape.add(roughBox({ x0: 2.14, x1: 2.46, z0: 1.54, z1: 1.82, y0: 1.68, y1: 1.95 }, 0.02, salt), C.cutStone);
}

/** The stone saws: a framed saw halfway through a block on the lowest step, and a neat stack of ashlar in front. */
export function addStoneSaws(shape: ShapeBuilder): void {
  let salt = SALT + 200;
  const floor = 0.6;
  shape.add(roughBox({ x0: 1.62, x1: 2.12, z0: 1.62, z1: 1.94, y0: floor, y1: floor + 0.3 }, 0.012, salt++), C.dressedStone);
  for (const x of [1.52, 2.22]) addHewnBeam(shape, [x, floor, 1.78], [x, floor + 0.72, 1.78], 0.05, salt++);
  addHewnBeam(shape, [1.46, floor + 0.7, 1.78], [2.28, floor + 0.7, 1.78], 0.05, salt++);
  for (const z of [1.72, 1.78, 1.84]) shape.add(roughBox({ x0: 1.5, x1: 2.24, z0: z - 0.005, z1: z + 0.005, y0: floor + 0.2, y1: floor + 0.34 }, 0.001, salt++), C.steel);
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 3 - (layer === 2 ? 1 : 0); i++) {
      const x0 = 2.08 + i * 0.27 + (layer === 1 ? 0.03 : 0) + (layer === 2 ? 0.13 : 0);
      shape.add(roughBox({ x0, x1: x0 + 0.255, z0: 2.72, z1: 2.95, y0: 0.03 + layer * 0.15, y1: 0.172 + layer * 0.15 }, 0.006, salt++), shadeVariant(C.linen, SALT, layer * 3 + i, 0.12), C.cutStone);
    }
  }
  shape.add(new THREE.CylinderGeometry(0.09, 0.075, 0.16, 8).translate(1.42, floor + 0.09, 1.66), C.oldWood);
}
