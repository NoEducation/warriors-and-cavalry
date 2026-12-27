import { describe, expect, it } from 'vitest';
import { enemiesOf } from '../src/ai/enemies-of';
import { readRealm } from '../src/ai/realm-snapshot';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { ownerWalkClass } from '../src/sim/owner-walk-class';
import { PlayerSight } from '../src/sim/player-sight';
import { Teams } from '../src/sim/teams';
import { UnitKind } from '../src/sim/unit-kind';
import { WalkClass } from '../src/sim/walk-rules';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import { run, runUntil } from './combat-world';
import { matchWorld } from './match-world';
import { keepId, teamSetup, teamWorld } from './team-world';

const fell = (world: World, slot: number): void => {
  expect(world.apply({ type: 'demolish', objectId: keepId(world, slot) }, slot).ok).toBe(true);
};
const ownedBy = (world: World, slot: number): number =>
  [...world.objects()].filter((o) => o.owner === slot).length + [...world.units()].filter((u) => u.owner === slot).length;

describe('Teams', () => {
  it('without teams everyone is alone; raiders and nobody are no one\'s ally', () => {
    const teams = new Teams([0, 1]);
    expect(teams.allied(0, 0)).toBe(true);
    expect(teams.allied(0, 1)).toBe(false);
    expect(teams.allied(RAIDERS, 0)).toBe(false);
    expect(teams.allied(undefined, undefined)).toBe(false);
  });

  it('refuses a setup whose teams do not match its players', () => {
    expect(() => matchWorld({ ...teamSetup([1, 1, 2]), teams: [1, 2] })).toThrow(RangeError);
  });
});

describe('a war between teams', () => {
  it('allies stand side by side in peace while enemies fight', () => {
    const world = teamWorld([1, 1, 2]);
    const mine = world.spawnUnit(0, UnitKind.Spearman, 60, 60).id;
    const ally = world.spawnUnit(1, UnitKind.Spearman, 61, 60).id;
    run(world, 200);
    expect(world.unitById(mine)?.hitPoints).toBe(world.unitById(ally)?.hitPoints);
    const foe = world.spawnUnit(2, UnitKind.Spearman, 60, 61).id;
    runUntil(world, () => !world.unitById(foe) || !world.unitById(mine) || !world.unitById(ally), 3000);
  });

  it('refuses an order to attack an ally\'s building', () => {
    const world = teamWorld([1, 1, 2]);
    const unit = world.spawnUnit(0, UnitKind.Spearman, 60, 60).id;
    expect(world.apply({ type: 'orderAttack', unitIds: [unit], targetObjectId: keepId(world, 1) }, 0).ok).toBe(false);
    expect(world.apply({ type: 'orderAttack', unitIds: [unit], targetObjectId: keepId(world, 2) }, 0).ok).toBe(true);
  });

  it('opens a gate to allies, not to enemies, and an ally standing in it does not take it', () => {
    const world = teamWorld([1, 1, 2]);
    const placed = world.apply({ type: 'placeBuilding', kind: ObjectKind.Gate, tx: 108, ty: 108 }, 1);
    if (!placed.ok || !('object' in placed)) throw new Error('no gate');
    const seen = (slot: number): WalkClass => ownerWalkClass(world, slot)(108, 108);
    expect(seen(0)).toBe(seen(1));
    expect(seen(2)).toBe(WalkClass.Blocked);
    world.spawnUnit(0, UnitKind.Spearman, 108, 108);
    run(world, 300);
    expect(world.objectById(placed.object.id)?.owner).toBe(1);
  });

  it('shares what allies see', () => {
    const allied = new PlayerSight(teamWorld([1, 1, 2]));
    expect(allied.sees(100, 100)).toBe(true);
    expect(allied.sees(100, 30)).toBe(false);
    expect(new PlayerSight(teamWorld([1, 2, 3])).sees(100, 100)).toBe(false);
  });

  it('goes on when a castle falls, whose soldiers and buildings are gone on the next tick', () => {
    const world = teamWorld([1, 2, 3]);
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 104, ty: 104 }, 1);
    world.spawnUnit(1, UnitKind.Spearman, 60, 60);
    fell(world, 1);
    expect(world.outcome).toEqual({ phase: 'playing', winners: [], out: [1], beaten: [1] });
    run(world, 1);
    expect(ownedBy(world, 1)).toBe(0);
    expect(ownedBy(world, 2)).toBeGreaterThan(0);
    expect(world.finished).toBe(false);
  });

  it('a team wins together, the one whose castle fell too', () => {
    const world = teamWorld([1, 1, 2, 2]);
    fell(world, 0);
    expect(world.outcome).toEqual({ phase: 'playing', winners: [], out: [0], beaten: [] });
    expect(world.finished).toBe(false); // the ally fights on
    fell(world, 2);
    fell(world, 3);
    expect(world.outcome).toEqual({ phase: 'ended', winners: [0, 1], out: [0, 2, 3], beaten: [2, 3] });
  });

  it('is over for a player once their whole team is out', () => {
    const world = teamWorld([1, 2, 3]);
    fell(world, 0);
    expect(world.outcome.phase).toBe('playing');
    expect(world.finished).toBe(true);
  });

  it('tells worlds with other teams apart by checksum, and everyone alone from no teams not at all', () => {
    const sum = (teams: readonly number[]): number => worldChecksum(matchWorld(teamSetup(teams)));
    expect(sum([1, 1, 2])).not.toBe(sum([1, 2, 2]));
    expect(sum([1, 2, 3])).toBe(worldChecksum(matchWorld({ ...teamSetup([1, 2, 3]), teams: undefined })));
  });
});

describe('the computer among several players', () => {
  it('fights the other teams only and marches on the nearest enemy Keep', () => {
    const world = teamWorld([1, 2, 3, 2]);
    expect(enemiesOf(world, 1)).toEqual([0, 2]);
    expect(readRealm(world, 1).enemyKeep?.owner).toBe(2); // (92, 22) is nearer to (92, 92) than (22, 22)
    fell(world, 2);
    run(world, 1);
    expect(readRealm(world, 1).enemyKeep?.owner).toBe(0);
  });
});
