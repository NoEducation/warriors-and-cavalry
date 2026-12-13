// Which side of the computer's castle faces its enemy: the compass side pointing most toward the enemy Keep.
import type { Facing } from '../sim/facing';
import { centreOf } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';

/** The four sides with their outward direction, in the order ties are broken. */
const SIDES: ReadonlyArray<readonly [Facing, number, number]> = [
  ['north', 0, -1],
  ['east', 1, 0],
  ['south', 0, 1],
  ['west', -1, 0],
];

/** The step `[dx, dy]` from a tile of `side` to the tile just outside it. */
export function outwardStep(side: Facing): readonly [number, number] {
  const [, dx, dy] = SIDES.find(([facing]) => facing === side)!;
  return [dx, dy];
}

/**
 * The side whose outward direction best matches the way from the own Keep's centre to the enemy Keep's centre
 * (largest dot product; ties go to the first of north, east, south, west); north without either Keep.
 */
export function enemySide(snapshot: RealmSnapshot): Facing {
  if (snapshot.keep === null || snapshot.enemyKeep === null) return 'north';
  const from = centreOf(snapshot.keep);
  const to = centreOf(snapshot.enemyKeep);
  let best: Facing = 'north';
  let bestScore = -Infinity;
  for (const [facing, dx, dy] of SIDES) {
    const score = dx * (to.tx - from.tx) + dy * (to.ty - from.ty);
    if (score > bestScore) [best, bestScore] = [facing, score];
  }
  return best;
}
