// Which side of the computer's castle faces its enemy: the compass side pointing most toward the enemy Keep.
import type { Facing } from '../sim/facing';
import type { HomeArea } from '../sim/home-area';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import { enemiesOf } from './enemies-of';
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
 * (largest dot product; ties go to the first of north, east, south, west). An enemy without a Keep yet counts as in the
 * middle of its home area; north without an own Keep or without an enemy.
 */
export function enemySide(world: World, snapshot: RealmSnapshot): Facing {
  const to = enemyCentre(world, snapshot);
  if (snapshot.keep === null || to === null) return 'north';
  const from = centreOf(snapshot.keep);
  let best: Facing = 'north';
  let bestScore = -Infinity;
  for (const [facing, dx, dy] of SIDES) {
    const score = dx * (to.tx - from.tx) + dy * (to.ty - from.ty);
    if (score > bestScore) [best, bestScore] = [facing, score];
  }
  return best;
}

/** The enemy Keep's centre, else the centre of the nearest enemy's home area; null without an enemy. */
function enemyCentre(world: World, snapshot: RealmSnapshot): TileCoord | null {
  if (snapshot.enemyKeep !== null) return centreOf(snapshot.enemyKeep);
  const enemies = enemiesOf(world, snapshot.slot);
  const own = world.homeAreas.find((home) => home.slot === snapshot.slot);
  const gap = (area: HomeArea): number => (own ? (area.cx - own.cx) ** 2 + (area.cy - own.cy) ** 2 : 0);
  const areas = world.homeAreas.filter((home) => enemies.includes(home.slot));
  if (areas.length === 0) return null;
  const area = areas.reduce((best, each) => (gap(each) < gap(best) ? each : best));
  return { tx: area.cx, ty: area.cy };
}
