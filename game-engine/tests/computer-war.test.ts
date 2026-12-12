import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { ComputerPlayer } from '../src/ai/computer-player';
import { rallyPoint } from '../src/ai/rally-point';
import { readRealm } from '../src/ai/realm-snapshot';
import { WarPlanner } from '../src/ai/war-planner';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { ObjectKind } from '../src/sim/object-kind';
import type { TileCoord } from '../src/sim/tile-coord';
import { UnitKind } from '../src/sim/unit-kind';
import type { UnitView } from '../src/sim/unit-view';
import type { World } from '../src/sim/world';
import type { WorldCommand } from '../src/sim/world-command';
import { aiWorld, runWithComputers } from './ai-world';
import { openSlot } from './match-world';

const MEDIUM = AI_CONFIG.levels.medium;
const HARD = AI_CONFIG.levels.hard;

/** Slot 1's living soldiers. */
function soldiers(world: World): UnitView[] {
  return [...world.units()].filter((u) => u.owner === 1 && u.hitPoints > 0);
}

/** Slot 1's soldiers with an attack order on one of slot 0's buildings. */
function attackers(world: World): UnitView[] {
  return soldiers(world).filter((u) => {
    if (u.order !== 'attack' || u.target?.type !== 'building') return false;
    return world.objectById(u.target.id)?.owner === 0;
  });
}

/** A Medium computer for slot 1 and the inbox it submits to. */
function computer(): { player: ComputerPlayer; inbox: LocalInbox } {
  return { player: new ComputerPlayer(1, MEDIUM, 7), inbox: new LocalInbox() };
}

/** Runs in thinks until `done` holds (at most `limit` ticks); returns whether it did. */
function runUntil(world: World, player: ComputerPlayer, inbox: LocalInbox, done: () => boolean, limit: number): boolean {
  for (let i = 0; i < limit; i += MEDIUM.thinkTicks) {
    if (done()) return true;
    if (world.outcome.phase === 'ended') return false;
    runWithComputers(world, inbox, [player], MEDIUM.thinkTicks);
  }
  return done();
}

/** The walkable tiles nearest `at`, `count` of them, ring by ring. */
function tilesAround(world: World, at: TileCoord, count: number): TileCoord[] {
  const out: TileCoord[] = [];
  for (let ring = 0; out.length < count && ring < 10; ring++) {
    for (let ty = at.ty - ring; ty <= at.ty + ring; ty++) {
      for (let tx = at.tx - ring; tx <= at.tx + ring; tx++) {
        if (Math.max(Math.abs(tx - at.tx), Math.abs(ty - at.ty)) !== ring) continue;
        if (out.length < count && world.isWalkable(tx, ty)) out.push({ tx, ty });
      }
    }
  }
  return out;
}

/** The ids of every unit a command names. */
function unitIdsOf(command: WorldCommand): readonly number[] {
  if (command.type !== 'orderMove' && command.type !== 'orderAttack') return [];
  const target = command.type === 'orderAttack' && command.targetUnitId !== undefined ? [command.targetUnitId] : [];
  return [...command.unitIds, ...target];
}

/** Wraps `inbox` so every order naming a dead unit or a fallen building is counted in `bad`. */
function checking(inbox: LocalInbox, bad: string[]): LocalInbox {
  const submit = inbox.submit.bind(inbox);
  inbox.submit = ((world: World, slot: number, command: WorldCommand) => {
    for (const id of unitIdsOf(command)) {
      const unit = world.unitById(id);
      if (unit === undefined || unit.hitPoints <= 0) bad.push(`tick ${world.tickCount}: dead unit ${id}`);
    }
    if (command.type === 'orderAttack' && command.targetObjectId !== undefined) {
      if (world.objectById(command.targetObjectId) === undefined) bad.push(`tick ${world.tickCount}: fallen building`);
    }
    return submit(world, slot, command);
  }) as LocalInbox['submit'];
  return inbox;
}

describe('the war planner', () => {
  it('by tick 9000 attacks a slot-0 building', () => {
    const world = aiWorld();
    const { player, inbox } = computer();
    const bad: string[] = [];
    checking(inbox, bad);
    expect(runUntil(world, player, inbox, () => attackers(world).length > 0, 9000)).toBe(true);
    expect(world.tickCount).toBeLessThanOrEqual(9000);
    expect(bad).toEqual([]);
  });

  it('waits while the enemy is stronger, then attacks when the deadline passes', () => {
    const world = aiWorld();
    const guards = tilesAround(world, { tx: 30, ty: 18 }, 8); // just north of slot 0's Keep at (22, 22)
    for (const tile of guards) world.spawnUnit(0, UnitKind.Spearman, tile.tx, tile.ty);
    const { player, inbox } = computer();
    const deadline = MEDIUM.firstAttackTick + MEDIUM.attackDeadlineTicks;
    expect(runUntil(world, player, inbox, () => attackers(world).length > 0, deadline - 40)).toBe(false);
    expect(world.tickCount).toBeGreaterThan(MEDIUM.firstAttackTick);
    expect(runUntil(world, player, inbox, () => attackers(world).length > 0, 2400)).toBe(true);
    expect(world.tickCount).toBeGreaterThanOrEqual(deadline);
  });

  it('a group losing badly is moved back to the rally point', () => {
    const world = aiWorld();
    const { player, inbox } = computer();
    expect(runUntil(world, player, inbox, () => attackers(world).length > 0, 9000)).toBe(true);
    const group = attackers(world);
    const centre = {
      tx: Math.floor(group.reduce((s, u) => s + u.tx, 0) / group.length),
      ty: Math.floor(group.reduce((s, u) => s + u.ty, 0) / group.length),
    };
    for (const tile of tilesAround(world, centre, 10)) world.spawnUnit(0, UnitKind.Spearman, tile.tx, tile.ty);
    const rally = rallyPoint(world, readRealm(world, 1))!;
    const ids = new Set(group.map((u) => u.id));
    const toRally = (u: UnitView): boolean => Math.max(Math.abs(u.moveTx - rally.tx), Math.abs(u.moveTy - rally.ty)) <= 6;
    const retreating = (): boolean => soldiers(world).some((u) => ids.has(u.id) && u.order === 'move' && toRally(u));
    expect(runUntil(world, player, inbox, retreating, 2 * MEDIUM.thinkTicks)).toBe(true);
  });

  it('a demolished target gets a new one on the next think, and no order names a dead unit', () => {
    const world = aiWorld();
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.WoodcutterHut, tx: 74, ty: 74 }, 0).ok).toBe(true);
    const hut = world.objectAt(74, 74)!; // within castleSkipRadius of the gathered group
    const { player, inbox } = computer();
    const bad: string[] = [];
    checking(inbox, bad);
    const onHut = (): boolean => attackers(world).some((u) => u.target!.id === hut.id);
    expect(runUntil(world, player, inbox, onHut, 9000)).toBe(true);
    expect(world.apply({ type: 'demolish', objectId: hut.id }, 0).ok).toBe(true);
    runWithComputers(world, inbox, [player], MEDIUM.thinkTicks);
    expect(attackers(world).length).toBeGreaterThan(0);
    expect(attackers(world).every((u) => u.target!.id !== hut.id)).toBe(true);
    runWithComputers(world, inbox, [player], 3000);
    expect(bad).toEqual([]);
  });

  it('gives no commands after slot 0 demolished its own Keep (the match ended)', () => {
    const world = aiWorld();
    const { player, inbox } = computer();
    runWithComputers(world, inbox, [player], 5000);
    expect(world.apply({ type: 'demolish', objectId: world.objectAt(22, 22)!.id }, 0).ok).toBe(true);
    expect(world.outcome.phase).toBe('ended');
    const before = inbox.log.length;
    runWithComputers(world, inbox, [player], 600);
    expect(inbox.log.length).toBe(before);
    expect(new WarPlanner().plan(world, readRealm(world, 1), MEDIUM)).toEqual([]);
  });

  it('gives no commands after slot 1 demolished its own Keep (slot 1 out)', () => {
    const world = aiWorld();
    const { player, inbox } = computer();
    runWithComputers(world, inbox, [player], 5000);
    expect(world.openingOf(1)?.phase).toBe('playing');
    const keep = [...world.objects()].find((o) => o.owner === 1 && o.kind === ObjectKind.Keep)!;
    expect(world.apply({ type: 'demolish', objectId: keep.id }, 1).ok).toBe(true);
    expect(world.outcome.out).toContain(1);
    const before = inbox.log.length;
    runWithComputers(world, inbox, [player], 600);
    expect(inbox.log.length).toBe(before);
    expect(new WarPlanner().plan(world, readRealm(world, 1), MEDIUM)).toEqual([]);
  });
});

/** A Medium war planner for slot 1 driven by hand, its commands applied as slot 1 after every think. */
class PlannerRun {
  public readonly planner = new WarPlanner();
  /** Every command the planner gave, with the tick it gave it. */
  public readonly given: { tick: number; command: WorldCommand }[] = [];

  public constructor(public readonly world: World) {}

  /** Runs `thinks` Medium thinks (one plan, then `thinkTicks` ticks each). */
  public think(thinks = 1): void {
    for (let i = 0; i < thinks; i++) {
      for (const command of this.planner.plan(this.world, readRealm(this.world, 1), MEDIUM)) {
        this.given.push({ tick: this.world.tickCount, command });
        this.world.apply(command, 1);
      }
      for (let t = 0; t < MEDIUM.thinkTicks; t++) this.world.tick();
    }
  }

  /** The commands given from tick `from` on that send the attack group at the unit `id`. */
  public recallsAt(id: number, from: number): number {
    return this.given.filter((g) => g.tick >= from && g.command.type === 'orderAttack' && g.command.targetUnitId === id)
      .length;
  }
}

/** Slot 1's Keep and its hit points now. */
function keepOf(world: World): { id: number; current: number } {
  const keep = [...world.objects()].find((o) => o.owner === 1 && o.kind === ObjectKind.Keep)!;
  return { id: keep.id, current: world.buildingHitPoints(keep.id)!.current };
}

/**
 * A war world where slot 1 has its opening and twelve Spearmen at its rally point, and a slot-0 Spearman (the
 * returned scout) hurt slot 1's Keep and then walked to an idle spot in slot 1's home area far from the Keep, all
 * while the planner thought.
 */
function hurtKeepWithScout(): { run: PlannerRun; scout: number } {
  const world = aiWorld();
  openSlot(world, 1);
  const rally = rallyPoint(world, readRealm(world, 1))!;
  for (const tile of tilesAround(world, rally, 12)) world.spawnUnit(1, UnitKind.Spearman, tile.tx, tile.ty);
  const run = new PlannerRun(world);
  const scout = world.spawnUnit(0, UnitKind.Spearman, 97, 96).id; // by the Keep's south-east corner
  const keep = keepOf(world);
  expect(world.apply({ type: 'orderAttack', unitIds: [scout], targetObjectId: keep.id }, 0).ok).toBe(true);
  for (let i = 0; i < 100 && keepOf(world).current === keep.current; i++) run.think();
  expect(keepOf(world).current).toBeLessThan(keep.current);
  expect(world.apply({ type: 'orderMove', unitIds: [scout], tx: 118, ty: 108 }, 0).ok).toBe(true);
  run.think(30); // the scout walks off and stands idle
  expect(world.unitById(scout)!.order).toBe('idle');
  return { run, scout };
}

describe('the war planner with an intruder at home', () => {
  it('starts its attack despite a lone idle scout, and a hurt Keep the scout left does not call it home', () => {
    const { run, scout } = hurtKeepWithScout();
    const world = run.world;
    while (world.tickCount < MEDIUM.firstAttackTick) run.think();
    const attacking = (): boolean => run.planner.group.size > 0;
    const limit = (AI_CONFIG.gatherPauseThinks + 5) * MEDIUM.thinkTicks;
    for (let t = 0; t < limit && !attacking(); t += MEDIUM.thinkTicks) run.think();
    expect(attacking()).toBe(true);
    const from = world.tickCount;
    run.think(20);
    expect(run.recallsAt(scout, from)).toBe(0);
    expect(run.planner.group.size).toBeGreaterThan(0);
  });

  it('calls the attack group home when the Keep is losing hit points now', () => {
    const { run, scout } = hurtKeepWithScout();
    const world = run.world;
    while (world.tickCount < MEDIUM.firstAttackTick) run.think();
    for (let i = 0; i < AI_CONFIG.gatherPauseThinks + 5 && run.planner.group.size === 0; i++) run.think();
    expect(run.planner.group.size).toBeGreaterThan(0);
    const keep = keepOf(world);
    expect(world.apply({ type: 'orderAttack', unitIds: [scout], targetObjectId: keep.id }, 0).ok).toBe(true);
    let hitAt = -1;
    for (let i = 0; i < 100 && hitAt < 0; i++) {
      run.think();
      if (keepOf(world).current < keep.current) hitAt = world.tickCount;
    }
    expect(hitAt).toBeGreaterThan(0);
    run.think(2);
    expect(run.recallsAt(scout, hitAt - MEDIUM.thinkTicks)).toBeGreaterThan(0);
  });
});

describe('a Hard computer raiding', () => {
  it('damages a gathering building of an idle slot 0 before any other building', () => {
    const world = aiWorld();
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.WoodcutterHut, tx: 60, ty: 40 }, 0).ok).toBe(true);
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.WheatFarm, tx: 40, ty: 60 }, 0).ok).toBe(true);
    const gatherers = new Set([world.objectAt(60, 40)!.id, world.objectAt(40, 60)!.id]);
    const player = new ComputerPlayer(1, HARD, 7);
    const inbox = new LocalInbox();
    const hurt = (): number[] =>
      [...world.objects()]
        .filter((o) => o.owner === 0)
        .filter((o) => {
          const hp = world.buildingHitPoints(o.id);
          return hp !== null && hp.current < hp.max;
        })
        .map((o) => o.id);
    for (let i = 0; i < 12000 && hurt().length === 0 && world.outcome.phase !== 'ended'; i += HARD.thinkTicks) {
      runWithComputers(world, inbox, [player], HARD.thinkTicks);
    }
    const first = hurt();
    expect(first.length).toBeGreaterThan(0);
    expect(first.every((id) => gatherers.has(id))).toBe(true);
  });
});
