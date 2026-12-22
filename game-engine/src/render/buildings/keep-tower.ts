// The Keep's upgrade: a tall corner tower with arrow loops, a corbelled crown and paired standards by the entrance.
import { ALL_SIDES } from './battlements';
import { addKeepCrown, HALL, loopAt, TOWER } from './keep-parts';
import { roughBox } from './rough-geometry';
import { addMasonry } from './rough-masonry';
import { addLoop, openingHole } from './rough-openings';
import { addHewnBeam } from './rough-timber';
import type { ShapeBuilder } from './shape-builder';
import { SHAPE_COLORS } from './shape-parts';

const SALT = 0x5e1;
const PROUD = 0.045;

/** Adds the corner tower and the standards to a Keep. */
export function addKeepTower(shape: ShapeBuilder): void {
  const loops = ALL_SIDES.map((face) => loopAt(TOWER, face, 0.895, 2.72));
  loops.push(loopAt(TOWER, 'west', 0.895, 1.1));
  addMasonry(shape, TOWER, {
    salt: SALT, courseHeight: 0.28, stoneLength: 0.44, proud: PROUD,
    batter: { height: 0.6, spread: 0.13 }, holes: loops.map(openingHole),
  });
  loops.forEach((at, i) => addLoop(shape, at, PROUD + 0.012, SALT + 100 * (i + 1)));
  addCorbels(shape);
  addKeepCrown(shape, TOWER, 0.09, SALT + 1000);
  for (const x of [1.32, 2.68]) addStandard(shape, x);
}

/** Stone brackets carrying the crown out from the wall. */
function addCorbels(shape: ShapeBuilder): void {
  const [y0, y1] = [TOWER.y1 - 0.16, TOWER.y1];
  for (let i = 0; i < 3; i++) {
    const at = TOWER.x0 + 0.1 + (i * (TOWER.x1 - TOWER.x0 - 0.2)) / 2;
    const [a, b] = [at - 0.05, at + 0.05];
    const boxes = [
      { x0: a, x1: b, z0: TOWER.z0 - 0.09, z1: TOWER.z0 },
      { x0: a, x1: b, z0: TOWER.z1, z1: TOWER.z1 + 0.09 },
      { x0: TOWER.x0 - 0.09, x1: TOWER.x0, z0: a, z1: b },
      { x0: TOWER.x1, x1: TOWER.x1 + 0.09, z0: a, z1: b },
    ];
    boxes.forEach((box, k) => shape.add(roughBox({ ...box, y0, y1 }, 0.02, SALT + 1500 + i * 4 + k), SHAPE_COLORS.dressedStone));
  }
}

/** A long banner hung from a pole on the hall's front. */
function addStandard(shape: ShapeBuilder, x: number): void {
  const z = HALL.z1 + 0.07;
  addHewnBeam(shape, [x - 0.16, 2.14, z], [x + 0.16, 2.14, z], 0.035, SALT + 1600);
  shape.addBox({ x0: x - 0.11, x1: x + 0.11, z0: z - 0.012, z1: z + 0.012, y0: 1.24, y1: 2.13 }, SHAPE_COLORS.banner);
  shape.addBox({ x0: x - 0.11, x1: x + 0.11, z0: z - 0.015, z1: z + 0.016, y0: 1.33, y1: 1.39 }, SHAPE_COLORS.cropGold);
}
