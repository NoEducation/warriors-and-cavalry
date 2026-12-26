// Which steps a walker may take: tiles are ground, stairs, a wall top or blocked, and the walk's mode decides whether
// it may climb onto the wall walk or drop off it. Pure, so the path-finder and the walker apply the same rule.

/**
 * What a tile is to a walker: blocked, ground, stairs (joining ground and wall walk), a wall top, a lookout (a tower),
 * the roof of a keep, or the part of that roof behind the keep's door (where the way up from the ground comes out).
 * The last four are the top level.
 */
export const WalkClass = { Blocked: 0, Ground: 1, Stairs: 2, Top: 3, Lookout: 4, KeepRoof: 5, KeepDoor: 6 } as const;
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

/** True for the classes on the top level: wall tops, lookouts and keep roofs. */
export function isTopLevel(c: WalkClass): boolean {
  return c === WalkClass.Top || c === WalkClass.Lookout || isKeep(c);
}

/** True for the tiles of a keep. */
export function isKeep(c: WalkClass): boolean {
  return c === WalkClass.KeepRoof || c === WalkClass.KeepDoor;
}

/** True for a step between the ground level and a lookout or keep: a climb up or down inside it. */
export function isLookoutClimb(from: WalkClass, to: WalkClass): boolean {
  const inside = (c: WalkClass): boolean => c === WalkClass.Lookout || isKeep(c);
  return (inside(from) && !isTopLevel(to)) || (inside(to) && !isTopLevel(from));
}

/**
 * True when two neighbouring top-level tiles are one walk: wall tops and towers join each other, and a keep's roof
 * only itself, because the keep is entered by its door and never from a wall beside it.
 */
export function joinsOnTop(a: WalkClass, b: WalkClass): boolean {
  return isTopLevel(a) && isTopLevel(b) && isKeep(a) === isKeep(b);
}

/**
 * Whether a walker may step from a tile of class `from` to a neighbour of class `to` in `mode`; `sideA` and `sideB`
 * are the classes of the two tiles beside a diagonal step (ignored for a straight one). A `from` of `Blocked` (a tile
 * built over under the walker) counts as ground, so walkers can walk off it. The wall walk joins the ground only by
 * stairs; a keep's roof joins the ground only by its door, and nothing else.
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
    if (isTopLevel(to)) return joinsOnTop(start, to); // along the walk, diagonals too: wall runs join at their corners
    if (diagonal) return false;
    return isKeep(start) ? start === WalkClass.KeepDoor : to === WalkClass.Stairs;
  }
  if (isTopLevel(to)) {
    if (diagonal || mode !== WalkMode.Climb) return false;
    return isKeep(to) ? to === WalkClass.KeepDoor : start === WalkClass.Stairs;
  }
  return !diagonal || (isGroundLevel(sideA) && isGroundLevel(sideB));
}
