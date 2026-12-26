// The geometry of a box of walls, the same for all four sides: tiles along a side, and Towers and corners on it.
import type { Facing } from '../sim/facing';
import type { TileCoord } from '../sim/tile-coord';
import type { TileBox } from './gate-corridor';

/** Each side's opposite. */
export const OPPOSITE: Readonly<Record<Facing, Facing>> = { north: 'south', south: 'north', east: 'west', west: 'east' };

/** The two sides that meet `side` at its ends, the one at its lower coordinate first. */
export function besideSides(side: Facing): readonly [Facing, Facing] {
  return runsAlongX(side) ? ['west', 'east'] : ['north', 'south'];
}

/** True for the north and south sides, whose walls run from west to east. */
export function runsAlongX(side: Facing): boolean {
  return side === 'north' || side === 'south';
}

/** The facing of a Gate in the wall of `side`, so it passes through it. */
export function gateFacing(side: Facing): Facing {
  return runsAlongX(side) ? 'north' : 'east';
}

/** The first and last coordinate along `side` of `box`. */
export function sideSpan(box: TileBox, side: Facing): readonly [number, number] {
  return runsAlongX(side) ? [box.x0, box.x1] : [box.y0, box.y1];
}

/** The tile at coordinate `along` on `side` of `box`, `inward` tiles inside the wall. */
export function sideTile(box: TileBox, side: Facing, along: number, inward = 0): TileCoord {
  if (side === 'north') return { tx: along, ty: box.y0 + inward };
  if (side === 'south') return { tx: along, ty: box.y1 - inward };
  return { tx: side === 'west' ? box.x0 + inward : box.x1 - inward, ty: along };
}

/** The footprint corner of a 2 × 2 Tower over tiles `along` and `along + 1` of `side`, its other half outside `box`. */
export function sideTower(box: TileBox, side: Facing, along: number): TileCoord {
  const { tx, ty } = sideTile(box, side, along);
  if (side === 'north') return { tx, ty: ty - 1 };
  return side === 'west' ? { tx: tx - 1, ty } : { tx, ty };
}

/** The footprint corners of the Towers over the two corner tiles of `side`, each otherwise outside `box`. */
export function cornerTowers(box: TileBox, side: Facing): readonly TileCoord[] {
  const [first, last] = sideSpan(box, side);
  return [sideTower(box, side, first - 1), sideTower(box, side, last)];
}
