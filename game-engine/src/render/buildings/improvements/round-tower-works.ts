// What the defence technologies add to a round tower: splayed buttresses between its sides, then iron bands and spikes.
import { faceFrame } from '../rough-geometry';
import { addRing, type RoundAxis, roundPoint } from '../rough-round';
import type { ShapeBuilder } from '../shape-builder';
import { SHAPE_COLORS as C } from '../shape-parts';
import { addButtress, addSpike } from './castle-works';

const SALT = 0xa71;

/** The parts of a round tower its improvements are fixed to: the radii of its drum and crown, and the top of its merlons. */
export interface RoundTowerParts {
  readonly shaft: number;
  readonly crown: number;
  readonly top: number;
}

/** Adds the improvements of `level` to the round tower about `axis`. */
export function addRoundTowerWorks(shape: ShapeBuilder, axis: RoundAxis, { shaft, crown, top }: RoundTowerParts, level: number): void {
  if (level < 1) return;
  const frame = faceFrame({ x0: 0, x1: 2 * axis.x, z0: 0, z1: axis.z + shaft - 0.03, y0: 0, y1: top }, 'south');
  for (let i = 0; i < 4; i++) {
    shape.turned((i + 0.5) * (Math.PI / 2), () => {
      addButtress(shape, frame, { along: axis.x, width: 0.36, top: 1.72, foot: 0.4, head: 0.1 }, SALT + i * 10);
    }, axis.x);
  }
  if (level < 2) return;
  for (const [i, y] of [1.27, 1.86].entries()) {
    addRing(shape, axis, { y0: y, y1: y + 0.09, inner: [shaft, shaft], outer: [shaft + 0.07, shaft + 0.07] }, 14, C.iron, SALT + 100 + i * 20, 0);
  }
  for (let i = 0; i < 10; i += 1) {
    const [x, , z] = roundPoint(axis, crown - 0.08, (2 * Math.PI * (i + 0.5)) / 10, 0);
    addSpike(shape, x, top - 0.01, z, 0.3);
  }
}
