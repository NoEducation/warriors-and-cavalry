// Test helper: a war on the flat 128 x 128 map with up to four castles, its players in the teams a test gives them.
import type { MatchSetup } from '../src/sim/match-setup';
import { ObjectKind } from '../src/sim/object-kind';
import type { World } from '../src/sim/world';
import { matchWorld, warSetup } from './match-world';

/** Each slot's Keep, the lowest-coordinate corner; its home area is centred 8 tiles further. */
export const KEEPS = Object.freeze([
  { tx: 22, ty: 22 },
  { tx: 92, ty: 92 },
  { tx: 92, ty: 22 },
  { tx: 22, ty: 92 },
] as const);

/** The setup of a war between slots 0, 1, … in `teams`, one entry per player. */
export function teamSetup(teams: readonly number[]): MatchSetup {
  const players = teams.map((_, slot) => slot);
  const homeAreas = players.map((slot) => ({ slot, cx: KEEPS[slot].tx + 8, cy: KEEPS[slot].ty + 8, radius: 24 }));
  return { ...warSetup(), homeAreas, players, teams };
}

/** A war of `teams` (see `teamSetup`) in which every slot's Keep stands. */
export function teamWorld(teams: readonly number[]): World {
  const world = matchWorld(teamSetup(teams));
  for (const slot of world.players) {
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Keep, ...KEEPS[slot] }, slot);
    if (world.openingOf(slot)?.phase !== 'playing') throw new Error(`slot ${slot} opening not ended`);
  }
  return world;
}

/** The id of `slot`'s standing Keep. */
export function keepId(world: World, slot: number): number {
  const keep = [...world.objects()].find((object) => object.owner === slot && object.kind === ObjectKind.Keep);
  if (!keep) throw new Error(`slot ${slot} has no keep`);
  return keep.id;
}
