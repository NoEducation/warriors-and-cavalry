import { describe, expect, it } from 'vitest';
import { AI_CONFIG, type LevelProfile } from '../src/ai/ai-config';
import { FlankPlan } from '../src/ai/flank-plan';
import { rallyPoint, walkableNear } from '../src/ai/rally-point';
import { readRealm } from '../src/ai/realm-snapshot';
import { WarPlanner } from '../src/ai/war-planner';
import { ObjectKind } from '../src/sim/object-kind';
import type { TileCoord } from '../src/sim/tile-coord';
import { UnitKind } from '../src/sim/unit-kind';
import type { UnitView } from '../src/sim/unit-view';
import type { World } from '../src/sim/world';
import type { WorldCommand } from '../src/sim/world-command';
import { aiWorld } from './ai-world';
import { openSlot } from './match-world';

/** The usual deadline, already over when the match starts: attacks from the first think with whoever has gathered, however strong the enemy, and never retreats. */
const RAID: LevelProfile = {
  ...AI_CONFIG.levels.medium, homeGuard: 0, firstAttackTick: -AI_CONFIG.levels.medium.attackDeadlineTicks, attackMarginTenths: 0, retreatBelowTenths: 0,
};
/** Fewer than `attackMinSoldiers`, so they raid the economy. */
const RAIDERS = 5;
const HUT: TileCoord = { tx: 60, ty: 40 };

/** `count` slot-1 soldiers of `kind` standing close round `at`. */
function spawnGroup(world: World, at: TileCoord, count: number, kind: UnitKind = UnitKind.Spearman): number[] {
  return Array.from({ length: count }, (_, i) => world.spawnUnit(1, kind, at.tx + (i % 3), at.ty + Math.floor(i / 3)).id);
}

/** Slot 1's planner and its thinks; it only knows what `readRealm` tells it. */
class Raid {
  public readonly planner = new WarPlanner();
  public last: readonly WorldCommand[] = [];

  public constructor(public readonly world: World, private readonly profile: LevelProfile = RAID) {}

  /** One plan, its commands, and the ticks to the next. */
  public think(): void {
    this.last = this.planner.plan(this.world, readRealm(this.world, 1), this.profile);
    for (const command of this.last) expect(this.world.apply(command, 1).ok).toBe(true);
    for (let t = 0; t < this.profile.thinkTicks; t++) this.world.tick();
  }

  /** Thinks until `done`, at most `limit` times; returns whether it came true. */
  public until(done: () => boolean, limit = 200): boolean {
    for (let i = 0; i < limit && !done(); i++) this.think();
    return done();
  }

  /** The living soldiers of the attack group. */
  public get group(): UnitView[] {
    return [...this.planner.group].map((id) => this.world.unitById(id)).filter((u) => u !== undefined);
  }

  /** Those of the group ordered at an enemy soldier. */
  public get fighters(): UnitView[] {
    return this.group.filter((u) => u.order === 'attack' && u.target?.type === 'unit');
  }
}

/** Slot 1 raiding slot 0's lone Woodcutter hut with `count` Spearmen, already on the way to it. */
function raidOnHut(count = RAIDERS): { raid: Raid; hut: number } {
  const world = aiWorld();
  openSlot(world, 1);
  expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.WoodcutterHut, ...HUT }, 0).ok).toBe(true);
  const hut = world.objectAt(HUT.tx, HUT.ty)!.id;
  spawnGroup(world, rallyPoint(world, readRealm(world, 1))!, count);
  const raid = new Raid(world, { ...RAID, attackMinSoldiers: 2 * count });
  expect(raid.until(() => raid.planner.group.size === count)).toBe(true);
  return { raid, hut };
}

/** True when one of `raid`'s group is about two thinks' walk from the hut, which falls quickly once they strike it. */
function nearHut(raid: Raid): boolean {
  return raid.group.some((u) => Math.max(Math.abs(u.tx - HUT.tx), Math.abs(u.ty - HUT.ty)) <= 16);
}

describe('raiders of the computer under attack', () => {
  it('go for the archer who shoots them, kill him and go back to the building', () => {
    const { raid } = raidOnHut(AI_CONFIG.fightersPerFoe);
    expect(raid.until(() => nearHut(raid))).toBe(true);
    const archer = raid.world.spawnUnit(0, UnitKind.Archer, HUT.tx + 1, HUT.ty - 3).id;
    expect(raid.until(() => raid.fighters.some((u) => u.target!.id === archer), 4)).toBe(true);
    expect(raid.until(() => raid.world.unitById(archer) === undefined, 20)).toBe(true);
    raid.think();
    const resent = raid.last.flatMap((c) => (c.type === 'orderAttack' && c.targetObjectId !== undefined ? c.unitIds : []));
    expect(resent.length).toBeGreaterThan(0);
    expect(resent).toEqual(raid.group.map((u) => u.id));
  });

  it('turn on an enemy who charges them on the way, before he strikes', () => {
    const { raid } = raidOnHut();
    const [first] = raid.group;
    const foe = raid.world.spawnUnit(0, UnitKind.Knight, first!.tx - 9, first!.ty).id;
    expect(raid.world.apply({ type: 'orderAttack', unitIds: [foe], targetUnitId: first!.id }, 0).ok).toBe(true);
    raid.think();
    expect(raid.fighters.some((u) => u.target!.id === foe)).toBe(true);
  });

  it('leave alone a soldier who does nothing to them', () => {
    const { raid } = raidOnHut();
    const [first] = raid.group;
    raid.world.spawnUnit(0, UnitKind.Spearman, first!.tx - 10, first!.ty);
    raid.think();
    expect(raid.fighters).toEqual([]);
  });

  it(`send at most ${AI_CONFIG.fightersPerFoe} at one foe; the others go on`, () => {
    const { raid } = raidOnHut(7);
    expect(raid.until(() => nearHut(raid))).toBe(true);
    raid.world.spawnUnit(0, UnitKind.Archer, HUT.tx + 1, HUT.ty - 3);
    expect(raid.until(() => raid.fighters.length > 0, 4)).toBe(true);
    expect(raid.fighters.length).toBe(AI_CONFIG.fightersPerFoe);
    expect(raid.group.length).toBe(7);
  });

  it('go on with the building when the archer stands on a wall out of their reach', () => {
    const { raid, hut } = raidOnHut();
    expect(raid.until(() => nearHut(raid))).toBe(true);
    const wall = { tx: HUT.tx + 1, ty: HUT.ty - 3 };
    raid.world.spawn(ObjectKind.Wall, wall.tx, wall.ty);
    raid.world.spawnUnit(0, UnitKind.Archer, wall.tx, wall.ty);
    expect(raid.until(() => raid.group.some((u) => u.attackerId > 0), 4)).toBe(true);
    raid.think();
    expect(raid.fighters).toEqual([]);
    expect(raid.group.some((u) => u.target?.id === hut)).toBe(true);
  });

  it('give up for a while on a foe they have no way to', () => {
    const { raid } = raidOnHut();
    expect(raid.until(() => nearHut(raid))).toBe(true);
    const [first] = raid.group;
    const yard = { tx: first!.tx - 9, ty: first!.ty - 3 };
    // Eight Towers round two by two tiles: no way in or out.
    for (let i = 0; i < 9; i++) if (i !== 4) raid.world.spawn(ObjectKind.Tower, yard.tx + (i % 3) * 2, yard.ty + Math.floor(i / 3) * 2);
    const foe = raid.world.spawnUnit(0, UnitKind.Spearman, yard.tx + 2, yard.ty + 2).id;
    const sentAtFoe: boolean[] = [];
    for (let i = 0; i < 5; i++) {
      raid.world.apply({ type: 'orderAttack', unitIds: [foe], targetUnitId: first!.id }, 0);
      raid.think();
      sentAtFoe.push(raid.last.some((c) => c.type === 'orderAttack' && c.targetUnitId === foe));
    }
    expect(sentAtFoe).toEqual([true, false, false, false, false]);
  });
});

describe('a flanking attack that is attacked while it gathers', () => {
  it('fights, then goes on to its points and strikes', () => {
    const world = aiWorld();
    openSlot(world, 1);
    spawnGroup(world, rallyPoint(world, readRealm(world, 1))!, 10);
    const raid = new Raid(world, { ...AI_CONFIG.levels.hard, homeGuard: 0, firstAttackTick: 0, retreatBelowTenths: 0 });
    expect(raid.until(() => raid.planner.group.size === 10)).toBe(true);
    for (let i = 0; i < 6; i++) raid.think();
    const [first] = raid.group;
    const spot = walkableNear(world, { tx: first!.tx - 6, ty: first!.ty })!;
    const foe = world.spawnUnit(0, UnitKind.Spearman, spot.tx, spot.ty).id;
    world.apply({ type: 'orderAttack', unitIds: [foe], targetUnitId: first!.id }, 0);
    raid.think();
    const fought = raid.fighters.map((u) => u.id);
    expect(fought.length).toBeGreaterThan(0);
    expect(raid.until(() => world.unitById(foe) === undefined, 40)).toBe(true);
    raid.think();
    raid.think();
    const back = raid.group.filter((u) => fought.includes(u.id));
    expect(back.length).toBeGreaterThan(0);
    for (const u of back) expect(u.order).toBe('move');
    const front = new FlankPlan(0, false).frontPoint(world, readRealm(world, 1))!;
    const close = (u: UnitView): boolean => Math.max(Math.abs(u.tx - front.tx), Math.abs(u.ty - front.ty)) <= AI_CONFIG.rallyRadius;
    expect(raid.until(() => raid.group.some(close), 150)).toBe(true);
    expect(raid.until(() => raid.group.every((u) => u.order === 'attack' && u.target?.type === 'building'), 150)).toBe(true);
  });
});
