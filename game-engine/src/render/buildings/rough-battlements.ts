// Weathered battlements: the walls' rhythm and heights, in separate chipped stones, and a boarded roof walk.
import type { Facing } from '../../sim/facing';
import { BATTLEMENT_SIZES, edgeBox, merlonCentres, type WalkArea } from './battlements';
import { facetGeometry, jitter, roughBox, type Vec3 } from './rough-geometry';
import { shadeVariant } from './shade-variant';
import type { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** How far stones are chipped, and how much their shade varies. */
const WEAR = { chip: 0.022, capChip: 0.03, shadeSwing: 0.17, boardWidth: 0.17 } as const;

/** Adds battlements on `sides` of `area` at height `walk`, in chipped, uneven stones; `lean` makes each merlon one stone, for walls built by the hundred. */
export function addRoughParapet(shape: ShapeBuilder, area: WalkArea, sides: readonly Facing[], walk: number, salt: number, lean = false): void {
  const { thickness: t, breastwork, merlonHeight, cap, merlonWidth: w, overhang: o } = BATTLEMENT_SIZES;
  const [breastTop, merlonTop] = [walk + breastwork, walk + breastwork + merlonHeight];
  let index = 0;
  const stone = (box: BoxSpec, chip: number, color: number): void => {
    shape.add(roughBox(box, chip, salt + index, true), shadeVariant(color, salt, index++, WEAR.shadeSwing), SHAPE_COLORS.rubble);
  };
  for (const side of sides) {
    const across = side === 'north' || side === 'south';
    const [from, to] = across ? [area.x0, area.x1] : [area.z0, area.z1];
    const centres = merlonCentres(from, to);
    const step = (to - from) / centres.length;
    for (const centre of centres) {
      stone(edgeBox(area, side, centre - step / 2, centre + step / 2, t, walk - 0.02, breastTop), WEAR.chip / 2, SHAPE_COLORS.rubble);
      const [a, b] = [centre - w / 2, centre + w / 2];
      const joint = breastTop + merlonHeight * (0.5 + jitter(salt, index, 0.12));
      if (!lean) stone(edgeBox(area, side, a, b, t, breastTop - 0.01, joint), WEAR.chip, SHAPE_COLORS.rubble);
      stone(edgeBox(area, side, a, b, t, lean ? breastTop - 0.01 : joint, merlonTop), WEAR.chip, SHAPE_COLORS.rubble);
      stone(edgeBox(area, side, a - o, b + o, t + o, merlonTop - 0.01, merlonTop + cap), WEAR.capChip, SHAPE_COLORS.dressedStone);
    }
  }
}

/** Adds a plain breastwork on `sides` of `area` at height `walk`: two capped stones to a side, for the low wall. */
export function addBreastwork(shape: ShapeBuilder, area: WalkArea, sides: readonly Facing[], walk: number, salt: number): void {
  const { thickness: t, breastwork, cap, overhang: o } = BATTLEMENT_SIZES;
  let index = 0;
  for (const side of sides) {
    const across = side === 'north' || side === 'south';
    const [from, to] = across ? [area.x0, area.x1] : [area.z0, area.z1];
    const middle = (from + to) / 2;
    for (const [a, b] of [[from, middle], [middle, to]]) {
      const stone = edgeBox(area, side, a, b, t, walk - 0.02, walk + breastwork);
      shape.add(roughBox(stone, WEAR.chip / 2, salt + index, true), shadeVariant(SHAPE_COLORS.rubble, salt, index++, WEAR.shadeSwing), SHAPE_COLORS.rubble);
      const top = edgeBox(area, side, a, b, t + o, walk + breastwork - 0.01, walk + breastwork + cap);
      shape.add(roughBox(top, WEAR.chip, salt + index, true), shadeVariant(SHAPE_COLORS.dressedStone, salt, index++, WEAR.shadeSwing), SHAPE_COLORS.rubble);
    }
  }
}

/** Adds a roof walk of old boards along x over `area`, their tops at `height`. */
export function addBoardWalk(shape: ShapeBuilder, area: WalkArea, height: number, salt: number): void {
  const count = Math.max(1, Math.round((area.z1 - area.z0) / WEAR.boardWidth));
  const width = (area.z1 - area.z0) / count;
  const under = { ...area, y0: height - 0.05, y1: height - 0.03 };
  shape.addBox(under, SHAPE_COLORS.windowDark);
  for (let i = 0; i < count; i++) {
    const z0 = area.z0 + i * width;
    const joint = area.x0 + (area.x1 - area.x0) * (0.5 + jitter(salt, i, 0.3));
    for (const [k, [x0, x1]] of [[area.x0, joint], [joint, area.x1]].entries()) {
      const [a, b, n, s] = [x0 + 0.004, x1 - 0.004, z0 + 0.006, z0 + width - 0.006];
      const top: Vec3[] = [[a, height, n], [b, height, n], [b, height, s], [a, height, s]];
      const board = facetGeometry([{ corners: top, behind: [a, height - 1, n] }]);
      shape.add(board, shadeVariant(SHAPE_COLORS.oldWood, salt, i * 2 + k, 0.22));
    }
  }
}

/** Adds a course of separate dressed blocks round `spec`, standing `proud` out of it and reaching in under the walk. */
export function addStringCourse(shape: ShapeBuilder, spec: BoxSpec, proud: number, salt: number): void {
  const area = { x0: spec.x0 - proud, x1: spec.x1 + proud, z0: spec.z0 - proud, z1: spec.z1 + proud };
  let index = 0;
  for (const side of ['north', 'south', 'west', 'east'] as const) {
    const across = side === 'north' || side === 'south';
    const [from, to] = across ? [area.x0, area.x1] : [area.z0, area.z1];
    const count = Math.max(2, Math.round((to - from) / 0.5));
    for (let i = 0; i < count; i++) {
      const [a, b] = [from + ((to - from) * i) / count, from + ((to - from) * (i + 1)) / count];
      const box = edgeBox(area, side, a, b, proud + 0.05, spec.y0, spec.y1);
      shape.add(roughBox(box, 0.014, salt + index), shadeVariant(SHAPE_COLORS.dressedStone, salt, index++, WEAR.shadeSwing), SHAPE_COLORS.rubble);
    }
  }
}
