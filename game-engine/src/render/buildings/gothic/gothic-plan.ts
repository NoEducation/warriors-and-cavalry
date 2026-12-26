// The plan of the gothic keep: its stone boxes, the roofs soldiers stand on, and its colours.
import { STAND_HEIGHTS } from '../../../sim/stand-height';
import type { KeepRoof } from '../keep-parts';
import type { BoxSpec } from '../shape-parts';

/** Pale ashlar, carved limestone, blue slate, stained glass and gilding. */
export const GOTHIC_COLORS = {
  ashlar: 0xada38f,
  carved: 0xc6bba2,
  slate: 0x3c5070,
  crest: 0xd6a53a,
  /** Mostly deep blue, with ruby, amber and sea green between. */
  glass: [0x244f9e, 0x2f62b8, 0x9c2430, 0x1d3f86, 0xd9992e, 0x2b7f86],
} as const;

const { gothicTerrace: TERRACE, gothicTowerRoof: TOWER_TOP } = STAND_HEIGHTS;

/** The body of the keep, under the terraces on both sides of the nave. */
export const BODY: BoxSpec = { x0: 0.72, z0: 0.5, x1: 3.28, z1: 3.1, y0: 0, y1: TERRACE };
/** The nave: a tall aisle down the middle, whose steep roof rises above the terraces. */
export const NAVE: BoxSpec = { x0: 1.57, z0: 0.5, x1: 2.43, z1: 3.32, y0: 0, y1: 3.45 };
export const NAVE_RIDGE = 4.72;
/** The gabled porch at the front of the nave, with the keep's door in it. */
export const PORCH: BoxSpec = { x0: 1.64, x1: 2.36, z0: NAVE.z1, z1: NAVE.z1 + 0.22, y0: 0, y1: 1.32 };
/** The great tower, on the same tiles as the upgraded keep's corner tower. */
export const GREAT_TOWER: BoxSpec = { x0: 0.24, z0: 0.24, x1: 1.55, z1: 1.55, y0: 0, y1: TOWER_TOP };
/** The twin towers of the front. */
export const FRONT_TOWERS: readonly BoxSpec[] = [0.42, 2.98].map((x0) => ({ x0, x1: x0 + 0.6, z0: 2.95, z1: 3.55, y0: 0, y1: 3.75 }));

/** The free part of the terrace west and east of the nave, and of the great tower's roof. */
const ROOFS = {
  tower: { x0: 0.56, z0: 0.56, x1: 1.23, z1: 1.23, height: TOWER_TOP },
  west: { x0: 0.96, z0: 1.85, x1: 1.36, z1: 2.72, height: TERRACE },
  east: { x0: 2.64, z0: 0.82, x1: 3.04, z1: 2.72, height: TERRACE },
} as const;

/** The roof a walker on the tile (dx, dy) from the gothic keep's corner stands on. */
export function gothicRoofAt(dx: number, dy: number): KeepRoof {
  if (dx >= 2) return ROOFS.east;
  return dy >= 2 ? ROOFS.west : ROOFS.tower;
}
