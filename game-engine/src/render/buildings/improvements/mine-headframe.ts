// What research adds to an Iron mine: a tall winding frame over the shaft.
import { addHewnBeam } from '../rough-timber';
import type { ShapeBuilder } from '../shape-builder';
import { SHAPE_COLORS as C } from '../shape-parts';
import { addBasket } from '../rough-props';
import { addWheel } from '../yard-props';

const SALT = 0x9d7;

/** Deep shafts: four raking legs over the crag carrying a big winding wheel, its rope and a full ore tub. */
export function addWindingFrame(shape: ShapeBuilder): void {
  let salt = SALT;
  const top = 2.35;
  for (const [x, head] of [[0.42, 0.84], [1.6, 1.18]]) {
    for (const [z, at] of [[0.2, 0.4], [0.98, 0.56]]) addHewnBeam(shape, [x, 0.55, z], [head, top, at], 0.08, salt++, C.logs);
  }
  for (const z of [0.4, 0.56]) addHewnBeam(shape, [0.74, top, z], [1.28, top, z], 0.07, salt++, C.logs);
  for (const x of [0.84, 1.18]) addHewnBeam(shape, [x, top, 0.32], [x, top, 0.64], 0.07, salt++, C.logs);
  addHewnBeam(shape, [0.68, 1.72, 0.66], [1.35, 1.72, 0.66], 0.055, salt++);
  addHewnBeam(shape, [0.62, 1.4, 0.76], [1.28, 1.98, 0.6], 0.045, salt++);
  addWheel(shape, 1.01, top + 0.24, 0.48, 0.24, 'x', SALT + 30);
  for (const x of [0.92, 1.1]) addHewnBeam(shape, [x, top, 0.48], [x, top + 0.28, 0.48], 0.045, salt++);
  addHewnBeam(shape, [1.01, 1.98, 0.72], [1.01, top + 0.24, 0.72], 0.022, salt++, C.rope, C.rope);
  addBasket(shape, 1.01, 0.72, 1.8, 0.11, C.rustOre, SALT + 40);
}
