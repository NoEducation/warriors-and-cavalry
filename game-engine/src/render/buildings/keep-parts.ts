// The Keep's stone boxes and roofs, and the look its hall, forebuilding and corner tower share.
import { STAND_HEIGHTS } from '../../sim/stand-height';
import type { Facing } from '../../sim/facing';
import { ALL_SIDES } from './battlements';
import type { FaceSpot, WallFace } from './detail-parts';
import { addBoardWalk, addRoughParapet, addStringCourse } from './rough-battlements';
import type { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** Height of the parapet band a crown puts on top of a part; its top is the roof walkers stand on. */
const CROWN = 0.14;
export const HALL: BoxSpec = { x0: 0.55, z0: 0.5, x1: 3.45, z1: 3.2, y0: 0, y1: STAND_HEIGHTS.keepHallRoof - CROWN };
export const TOWER: BoxSpec = { x0: 0.24, z0: 0.24, x1: 1.55, z1: 1.55, y0: 0, y1: STAND_HEIGHTS.keepTowerRoof - CROWN };
export const FORE: BoxSpec = { x0: 1.45, z0: 3.2, x1: 2.55, z1: 3.62, y0: 0, y1: 1.3 };
/** How far a walker on a roof stays in from its parapet. */
const ROOF_INSET = 0.3;

/** Where walkers stand on a roof of the Keep: the area, in model units, and the height above the floor. */
export interface KeepRoof {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
  readonly height: number;
}

/** The roof on top of `part`. */
export function roofOf(part: BoxSpec): KeepRoof {
  const i = ROOF_INSET;
  return { x0: part.x0 + i, z0: part.z0 + i, x1: part.x1 - i, z1: part.z1 - i, height: part.y1 + CROWN };
}

/** An arrow loop's place on `face` of `wall`. */
export function loopAt(wall: BoxSpec, face: WallFace, along: number, bottom: number): FaceSpot {
  return { wall, face, along, bottom, width: 0.075, height: 0.38 };
}

/** Tops `part` with a band of dressed stone, a boarded roof and weathered battlements, all standing `proud` of it; battlements on `sides`. */
export function addKeepCrown(shape: ShapeBuilder, part: BoxSpec, proud: number, salt: number, sides: readonly Facing[] = ALL_SIDES): void {
  const top = part.y1 + CROWN;
  addStringCourse(shape, { ...part, y0: part.y1, y1: top }, proud, salt);
  shape.addBox({ ...part, y0: part.y1 - 0.02, y1: top - 0.05 }, SHAPE_COLORS.mortar);
  addBoardWalk(shape, part, top, salt + 40);
  const { x0, z0, x1, z1 } = part;
  addRoughParapet(shape, { x0: x0 - proud, z0: z0 - proud, x1: x1 + proud, z1: z1 + proud }, sides, top, salt + 200);
}
