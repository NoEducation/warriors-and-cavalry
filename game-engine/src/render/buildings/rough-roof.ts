// Roofs of split boards: ragged overlapping courses on a slope, and a gable roof of two slopes with hewn trim.
import { facetGeometry, jitter, type Vec3 } from './rough-geometry';
import { addHewnBeam } from './rough-timber';
import { shadeVariant } from './shade-variant';
import type { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** Board roof tuning in world units. */
const BOARDS = { width: 0.13, course: 0.26, lift: 0.032, rag: 0.022, gap: 0.004, overlap: 0.05, shadeSwing: 0.24, clear: 0.05 } as const;

/** A slope along x from `x0` to `x1`, from its low edge to its high one, each a (z, y) point. */
export interface RoofSlope {
  readonly x0: number;
  readonly x1: number;
  readonly low: readonly [number, number];
  readonly high: readonly [number, number];
}

/** Adds overlapping courses of old split boards on `slope`, over a dark underside. */
export function addBoardSlope(shape: ShapeBuilder, slope: RoofSlope, salt: number): void {
  const { x0, x1, low, high } = slope;
  const length = Math.hypot(high[0] - low[0], high[1] - low[1]);
  const courses = Math.max(2, Math.round(length / BOARDS.course));
  const boards = Math.max(2, Math.round((x1 - x0) / BOARDS.width));
  const at = (x: number, v: number, lift: number): Vec3 => [x, low[1] + (high[1] - low[1]) * v + lift, low[0] + (high[0] - low[0]) * v];
  const under: Vec3 = [(x0 + x1) / 2, low[1] - 9, (low[0] + high[0]) / 2];
  const above: Vec3 = [under[0], high[1] + 9, under[2]];
  shape.add(facetGeometry([{ corners: [at(x0, 0.02, 0), at(x1, 0.02, 0), at(x1, 1, 0), at(x0, 1, 0)], behind: above }]), SHAPE_COLORS.door);
  for (let c = 0; c < courses; c++) {
    for (let i = 0; i < boards; i++) {
      const index = c * boards + i;
      const shift = (k: number): number => (k === 0 || k === boards ? 0 : jitter(salt + c, k, BOARDS.width * 0.25));
      const [a, b] = [x0 + ((x1 - x0) * i) / boards + shift(i) + BOARDS.gap, x0 + ((x1 - x0) * (i + 1)) / boards + shift(i + 1) - BOARDS.gap];
      const v0 = Math.max(0, c / courses + jitter(salt, index, BOARDS.rag) + (c === 0 ? BOARDS.rag : 0));
      const v1 = Math.min(1, (c + 1) / courses + BOARDS.overlap);
      const lift = BOARDS.lift + jitter(salt, index + 500, 0.008);
      const [p, q] = [at(a, v0, lift), at(b, v0, lift)];
      const down = (point: Vec3): Vec3 => [point[0], point[1] - lift, point[2]];
      const board = facetGeometry([
        { corners: [p, q, at(b, v1, 0.008), at(a, v1, 0.008)], behind: under },
        { corners: [p, q, down(q), down(p)], behind: [a, p[1], high[0]] },
      ]);
      shape.add(board, shadeVariant(SHAPE_COLORS.oldBoard, salt, index, BOARDS.shadeSwing), SHAPE_COLORS.oldWood);
    }
  }
}

/** Adds a board gable roof over `wall`, ridge along x, with boarded gables, bargeboards and a ridge beam. */
export function addBoardGable(shape: ShapeBuilder, wall: BoxSpec, rise: number, overhang: number, salt: number): void {
  const half = (wall.z1 - wall.z0) / 2;
  const zc = (wall.z0 + wall.z1) / 2;
  const [x0, x1] = [wall.x0 - overhang, wall.x1 + overhang];
  const eaves = wall.y1 + BOARDS.clear - (overhang * rise) / half;
  const ridge = wall.y1 + BOARDS.clear + rise;
  for (const side of [-1, 1]) {
    addBoardSlope(shape, { x0, x1, low: [zc + side * (half + overhang), eaves], high: [zc, ridge] }, salt + side * 40 + 40);
    for (const x of [x0 + 0.03, x1 - 0.03]) {
      addHewnBeam(shape, [x, eaves - 0.01, zc + side * (half + overhang - 0.03)], [x, ridge + 0.02, zc - side * 0.03], 0.06, salt + 90 + side + Math.round(x * 9));
    }
  }
  for (const [k, x] of [wall.x0, wall.x1].entries()) {
    const strips = Math.max(4, Math.round((half * 2) / 0.17));
    const top = (z: number): number => wall.y1 + (rise + BOARDS.clear) * (1 - Math.abs(z - zc) / half);
    for (let i = 0; i < strips; i++) {
      const [a, b] = [wall.z0 + (2 * half * i) / strips, wall.z0 + (2 * half * (i + 1)) / strips];
      const peak: Vec3[] = a < zc && b > zc ? [[x, top(zc), zc]] : [];
      const corners: Vec3[] = [[x, wall.y1, a], [x, top(a), a], ...peak, [x, top(b), b], [x, wall.y1, b]];
      shape.add(facetGeometry([{ corners, behind: [(x0 + x1) / 2, wall.y1, zc] }]), shadeVariant(SHAPE_COLORS.oldWood, salt, 300 + k * 20 + i, 0.2));
    }
  }
  addHewnBeam(shape, [x0 - 0.01, ridge + 0.03, zc], [x1 + 0.01, ridge + 0.03, zc], 0.07, salt + 99);
}
