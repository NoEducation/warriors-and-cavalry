// Which steps a walker may take: tiles are ground, stairs, a wall top or blocked, and the walk's mode decides whether
// it may climb onto the wall walk or drop off it. Pure, so the path-finder and the walker apply the same rule.

/**
 * What a tile is to a walker: blocked, ground, stairs (joining ground and wall walk), a wall top, a lookout (a tower
 * or the keep roof: on the top level), or the walker's own keep (a lookout with a door: also climbed from the ground;
 * only `ownerWalkClass` gives it).
 */
export const WalkClass = { Blocked: 0, Ground: 1, Stairs: 2, Top: 3, Lookout: 4, OwnKeep: 5 } as const;
export type WalkClass = (typeof WalkClass)[keyof typeof WalkClass];

/**
 * How a walk may use the wall walk: `Ground` trips may walk along it and down stairs but never climb up; `Climb` may
 * also go up stairs onto it.
 */
export const WalkMode = { Ground: 0, Climb: 1 } as const;
export type WalkMode = (typeof WalkMode)[keyof typeof WalkMode];

/** The walk class of tile (tx, ty); `Blocked` outside the map. */
export type WalkClassOf = (tx: number, ty: number) => WalkClass;

/** True for the classes a walker on the ground may stand on. */
export function isGroundLevel(c: WalkClass): boolean {
  return c === WalkClass.Ground || c === WalkClass.Stairs;
}

/** True for the classes on the top level: wall tops and lookouts. */
export function isTopLevel(c: WalkClass): boolean {
  return c === WalkClass.Top || isLookout(c);
}

/** True for a lookout, the walker's own keep included. */
function isLookout(c: WalkClass): boolean {
  return c === WalkClass.Lookout || c === WalkClass.OwnKeep;
}

/** True for a step between the ground level and a lookout: a climb up or down inside a tower or the keep. */
export function isLookoutClimb(from: WalkClass, to: WalkClass): boolean {
  return (isLookout(from) && !isTopLevel(to)) || (isLookout(to) && !isTopLevel(from));
}

/**
 * Whether a walker may step from a tile of class `from` to a neighbour of class `to` in `mode`; `sideA` and `sideB`
 * are the classes of the two tiles beside a diagonal step (ignored for a straight one). A `from` of `Blocked` (a tile
 * built over under the walker) counts as ground, so walkers can walk off it. The wall walk joins the ground only by
 * stairs; the walker's own keep also by its door, on any side.
 */
export function canStep(
  from: WalkClass,
  to: WalkClass,
  diagonal: boolean,
  sideA: WalkClass,
  sideB: WalkClass,
  mode: WalkMode,
): boolean {
  const start = from === WalkClass.Blocked ? WalkClass.Ground : from;
  if (to === WalkClass.Blocked) return false;
  if (isTopLevel(start)) {
    if (isTopLevel(to)) return true; // along the walk, diagonals too: wall runs join at their corners
    if (diagonal) return false;
    return to === WalkClass.Stairs || start === WalkClass.OwnKeep;
  }
  if (isTopLevel(to)) return !diagonal && (start === WalkClass.Stairs || to === WalkClass.OwnKeep) && mode === WalkMode.Climb;
  return !diagonal || (isGroundLevel(sideA) && isGroundLevel(sideB));
}
