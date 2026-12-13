import { describe, expect, it } from 'vitest';
import { AI_CONFIG, type LevelProfile } from '../src/ai/ai-config';
import { ComputerPlayer } from '../src/ai/computer-player';
import { FlankPlan } from '../src/ai/flank-plan';
import { centreOf, rallyPoint } from '../src/ai/rally-point';
import { readRealm } from '../src/ai/realm-snapshot';
import { WarPlanner } from '../src/ai/war-planner';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { ObjectKind } from '../src/sim/object-kind';
import type { TileCoord } from '../src/sim/tile-coord';
import { UnitKind } from '../src/sim/unit-kind';
import type { UnitView } from '../src/sim/unit-view';
import { World } from '../src/sim/world';
import type { WorldCommand } from '../src/sim/world-command';
import { Economy } from '../src/sim/economy';
import { GameMap } from '../src/sim/game-map';
import { resources } from '../src/sim/resource-kind';
import { TileType } from '../src/sim/tiles';
import { aiWorld, runWithComputers } from './ai-world';
import { MATCH_SIZE, openSlot, openSlotZero, warSetup } from './match-world';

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

/** A war planner for slot 1 (Medium by default) driven by hand, its commands applied as slot 1 after every think. */
class PlannerRun {
  public readonly planner = new WarPlanner();
  /** Every command the planner gave, with the tick it gave it. */
  public readonly given: { tick: number; command: WorldCommand }[] = [];

  public constructor(
    public readonly world: World,
    public readonly profile: LevelProfile = MEDIUM,
  ) {}

  /** Runs `thinks` thinks (one plan, then the profile's `thinkTicks` ticks each). */
  public think(thinks = 1): void {
    for (let i = 0; i < thinks; i++) {
      for (const command of this.planner.plan(this.world, readRealm(this.world, 1), this.profile)) {
        this.given.push({ tick: this.world.tickCount, command });
        this.world.apply(command, 1);
      }
      for (let t = 0; t < this.profile.thinkTicks; t++) this.world.tick();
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

/** A war world with slot 1's opening done and `count` slot-1 Spearmen at its rally point; slot 0 has no soldiers. */
function gatheredWorld(count: number): World {
  const world = aiWorld();
  openSlot(world, 1);
  const rally = rallyPoint(world, readRealm(world, 1))!;
  for (const tile of tilesAround(world, rally, count)) world.spawnUnit(1, UnitKind.Spearman, tile.tx, tile.ty);
  return world;
}

/** Thinks until the planner starts an attack; returns the commands of the think that started it. */
function firstAttack(run: PlannerRun): WorldCommand[] {
  for (let i = 0; i < 1000 && run.planner.group.size === 0; i++) run.think();
  expect(run.planner.group.size).toBeGreaterThan(0);
  const tick = run.given[run.given.length - 1]!.tick;
  return run.given.filter((g) => g.tick === tick).map((g) => g.command);
}

/** Distance from `p` to the segment from `a` to `b`. */
function segmentDistance(p: TileCoord, a: TileCoord, b: TileCoord): number {
  const [dx, dy] = [b.tx - a.tx, b.ty - a.ty];
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((p.tx - a.tx) * dx + (p.ty - a.ty) * dy) / length));
  return Math.sqrt((p.tx - a.tx - t * dx) ** 2 + (p.ty - a.ty - t * dy) ** 2);
}

/** Copies of slot 1's living soldiers `ids` as they stand now (the world's units change as it ticks). */
function standing(world: World, ids: readonly number[]): UnitView[] {
  const living = ids.map((id) => world.unitById(id)).filter((u) => u !== undefined && u.hitPoints > 0);
  return living.map((u) => ({ ...u! }));
}

/** The middle tile of `units` (rounded down). */
function middle(units: readonly UnitView[]): TileCoord {
  const tx = Math.floor(units.reduce((s, u) => s + u.tx, 0) / units.length);
  return { tx, ty: Math.floor(units.reduce((s, u) => s + u.ty, 0) / units.length) };
}

describe('a Hard computer attacking from two sides', () => {
  it('stages both halves at their points, then strikes from two sides at once', () => {
    const world = gatheredWorld(HARD.homeGuard + 10);
    const run = new PlannerRun(world, HARD);
    const plan = new FlankPlan(0, false);
    const front = plan.frontPoint(world, readRealm(world, 1))!;
    const side = plan.flankPoint(world, readRealm(world, 1))!;
    const commands = firstAttack(run);
    const group = [...run.planner.group];
    expect(group.length).toBe(10);
    expect(commands.some((c) => c.type === 'orderAttack')).toBe(false);
    const moves = commands.filter((c) => c.type === 'orderMove' && c.unitIds.every((id) => group.includes(id)));
    expect(moves).toEqual([
      { type: 'orderMove', unitIds: group.filter((_, i) => i % 2 === 0), tx: front.tx, ty: front.ty },
      { type: 'orderMove', unitIds: group.filter((_, i) => i % 2 === 1), tx: side.tx, ty: side.ty },
    ]);
    const main = group.filter((_, i) => i % 2 === 0);
    const flank = group.filter((_, i) => i % 2 === 1);
    const start = world.tickCount;
    let before: UnitView[] = [];
    let strike: WorldCommand[] = [];
    while (strike.length === 0 && world.tickCount - start <= AI_CONFIG.flankWaitTicks + 100) {
      before = standing(world, group);
      expect(before.some((u) => u.order === 'attack')).toBe(false); // staging: no half attacks yet
      const from = run.given.length;
      run.think();
      strike = run.given.slice(from).map((g) => g.command).filter((c) => c.type === 'orderAttack');
    }
    expect(strike.length).toBe(2);
    expect(world.tickCount - start).toBeLessThan(AI_CONFIG.flankWaitTicks);
    const settled = (u: UnitView, p: TileCoord): boolean =>
      u.order === 'idle' || Math.max(Math.abs(u.tx - p.tx), Math.abs(u.ty - p.ty)) <= AI_CONFIG.rallyRadius;
    for (const u of before) expect(settled(u, main.includes(u.id) ? front : side)).toBe(true);
    const onMain = strike.find((c) => c.type === 'orderAttack' && c.unitIds.includes(main[0]!))!;
    const onFlank = strike.find((c) => c.type === 'orderAttack' && c.unitIds.includes(flank[0]!))!;
    if (onMain.type !== 'orderAttack' || onFlank.type !== 'orderAttack') throw new Error('no strike');
    const target = world.objectById(onMain.targetObjectId!)!;
    expect(target.owner).toBe(0);
    expect(world.objectById(onFlank.targetObjectId!)?.owner).toBe(0);
    const mainAt = middle(before.filter((u) => main.includes(u.id)));
    const flankAt = middle(before.filter((u) => flank.includes(u.id)));
    expect(segmentDistance(flankAt, mainAt, centreOf(target))).toBeGreaterThanOrEqual(8);
  });

  it('within flankWaitTicks + 600 ticks both halves have attack orders on slot-0 buildings', () => {
    const world = gatheredWorld(HARD.homeGuard + 10);
    const run = new PlannerRun(world, HARD);
    firstAttack(run);
    const main = [...run.planner.group].filter((_, i) => i % 2 === 0);
    const flank = [...run.planner.group].filter((_, i) => i % 2 === 1);
    const onSlotZero = (id: number): boolean => {
      const u = world.unitById(id);
      if (u === undefined || u.order !== 'attack' || u.target?.type !== 'building') return false;
      return world.objectById(u.target.id)?.owner === 0;
    };
    const both = (): boolean => main.some(onSlotZero) && flank.some(onSlotZero);
    const start = world.tickCount;
    while (!both() && world.tickCount - start < AI_CONFIG.flankWaitTicks + 600) run.think();
    expect(both()).toBe(true);
  });

  it('Medium still attacks as one group', () => {
    const world = gatheredWorld(MEDIUM.homeGuard + 10);
    const run = new PlannerRun(world, MEDIUM);
    const commands = firstAttack(run);
    const group = [...run.planner.group];
    const attacks = commands.filter((c) => c.type === 'orderAttack');
    expect(attacks.length).toBe(1);
    expect(attacks[0]!.type === 'orderAttack' && [...attacks[0]!.unitIds]).toEqual(group);
    expect(commands.some((c) => c.type === 'orderMove' && c.unitIds.some((id) => group.includes(id)))).toBe(false);
  });
});

/**
 * A war world where slot 1's home is a small island in a two-tile water moat 13 and 14 tiles from (97, 97): its
 * soldiers can never reach slot 0, and their searches stay small.
 */
function moatWorld(): World {
  const tiles = new Uint8Array(MATCH_SIZE * MATCH_SIZE).fill(TileType.Grass);
  for (let ty = 70; ty < MATCH_SIZE; ty++) {
    for (let tx = 70; tx < MATCH_SIZE; tx++) {
      const ring = Math.max(Math.abs(tx - 97), Math.abs(ty - 97));
      if (ring === 13 || ring === 14) tiles[ty * MATCH_SIZE + tx] = TileType.Water;
    }
  }
  const heights = new Float32Array((MATCH_SIZE + 1) * (MATCH_SIZE + 1));
  const map = new GameMap(MATCH_SIZE, MATCH_SIZE, 1, heights, tiles);
  const world = openSlotZero(new World(map, new Economy(resources(100, 100, 100)), warSetup()));
  openSlot(world, 1);
  return world;
}

/** Whether any of slot 0's buildings has lost hit points. */
function slotZeroHurt(world: World): boolean {
  return [...world.objects()].some((o) => {
    if (o.owner !== 0) return false;
    const hp = world.buildingHitPoints(o.id);
    return hp !== null && hp.current < hp.max;
  });
}

/**
 * `profile` attacking from the first think with an `attackDeadlineTicks` of `deadline`: the stall clock runs as in
 * play, only shorter, so the moat tests stay cheap (stuck soldiers are re-sent every think until the attack ends).
 */
function quick(profile: LevelProfile, deadline: number): LevelProfile {
  return { ...profile, firstAttackTick: 0, attackDeadlineTicks: deadline };
}

describe('a stalled attack', () => {
  it('ends after attackDeadlineTicks without hurting a building, and the next attack takes the idle soldiers', () => {
    const world = moatWorld();
    const profile = quick(MEDIUM, 600);
    const rally = rallyPoint(world, readRealm(world, 1))!;
    // 11 Spearmen: the 3 lowest ids guard the home, so 8 go out, enough to attack at once.
    for (const tile of tilesAround(world, rally, 11)) world.spawnUnit(1, UnitKind.Spearman, tile.tx, tile.ty);
    const run = new PlannerRun(world, profile);
    for (let i = 0; i < 100 && run.planner.group.size === 0; i++) run.think();
    expect(run.planner.group.size).toBe(8);
    const started = world.tickCount;
    const idle = tilesAround(world, rally, 4).map((tile) => world.spawnUnit(1, UnitKind.Spearman, tile.tx, tile.ty).id);
    const limit = profile.attackDeadlineTicks + 3 * profile.thinkTicks;
    for (let i = 0; i < limit && run.planner.group.size > 0; i += profile.thinkTicks) run.think();
    expect(run.planner.group.size).toBe(0);
    expect(world.tickCount - started).toBeGreaterThanOrEqual(profile.attackDeadlineTicks);
    expect(slotZeroHurt(world)).toBe(false);
    for (let i = 0; i < 3000 && run.planner.group.size === 0; i += profile.thinkTicks) run.think();
    const next = run.planner.group;
    expect(next.size).toBeGreaterThan(0);
    expect(idle.every((id) => next.has(id))).toBe(true);
  }, 60_000);

  it('a Hard flank attack that never reaches its points ends by flankWaitTicks + attackDeadlineTicks', () => {
    const world = moatWorld();
    const profile = quick(HARD, 300);
    const rally = rallyPoint(world, readRealm(world, 1))!;
    // 12 Spearmen: the 4 lowest ids guard the home, so 8 go out and split into two halves.
    for (const tile of tilesAround(world, rally, 12)) world.spawnUnit(1, UnitKind.Spearman, tile.tx, tile.ty);
    const run = new PlannerRun(world, profile);
    for (let i = 0; i < 100 && run.planner.group.size === 0; i++) run.think();
    expect(run.planner.group.size).toBe(8);
    const started = world.tickCount;
    const limit = AI_CONFIG.flankWaitTicks + profile.attackDeadlineTicks + 3 * profile.thinkTicks;
    for (let i = 0; i < limit && run.planner.group.size > 0; i += profile.thinkTicks) run.think();
    expect(run.planner.group.size).toBe(0);
    expect(world.tickCount - started).toBeLessThanOrEqual(limit);
    expect(slotZeroHurt(world)).toBe(false);
  }, 60_000);
});
