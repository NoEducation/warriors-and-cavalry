import { beforeAll, describe, expect, it } from 'vitest';
import { AI_CONFIG, type LevelProfile } from '../src/ai/ai-config';
import { type CommandSink, ComputerPlayer } from '../src/ai/computer-player';
import { readRealm } from '../src/ai/realm-snapshot';
import type { OuterWard, WardStep } from '../src/ai/outer-ward';
import { WallRing } from '../src/ai/wall-ring';
import { WardPlanner } from '../src/ai/ward-planner';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import type { MapObject } from '../src/sim/map-object';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';
import { technologyForBuilding } from '../src/sim/technology';
import { ResourceKind } from '../src/sim/resource-kind';
import { inBox } from '../src/ai/gate-corridor';
import { Footprint } from '../src/sim/footprint';
import type { TileCoord } from '../src/sim/tile-coord';
import type { Unit } from '../src/sim/unit';
import { UnitKind } from '../src/sim/unit-kind';
import type { UnitView } from '../src/sim/unit-view';
import { hasWallWalk, WALK_WALLS } from '../src/sim/wall-kind';
import type { World } from '../src/sim/world';
import type { WorldCommand } from '../src/sim/world-command';
import { aiWorld, keepReachesBorder, runWithComputers } from './ai-world';
import { openSlot } from './match-world';

const CASTLE: readonly ObjectKind[] = [...WALK_WALLS, ObjectKind.Gate, ObjectKind.Tower];

/** A sink that applies every command at once through a `LocalInbox` and records slot 1's. */
class RecordingInbox implements CommandSink {
  public readonly sent: WorldCommand[] = [];
  private readonly inbox = new LocalInbox();

  /** Records `command` and applies it. */
  public submit(world: World, slot: number, command: WorldCommand): unknown {
    if (slot === 1) this.sent.push(command);
    return this.inbox.submit(world, slot, command);
  }
}

/** `level`'s profile never attacking, so the match lasts while it builds (slot 0 has no army). */
function peaceful(level: 'easy' | 'medium' | 'hard'): LevelProfile {
  return { ...AI_CONFIG.levels[level], firstAttackTick: 1_000_000, attackDeadlineTicks: 1_000_000 };
}

/** How many buildings of `kind` slot 1 owns. */
function owned(world: World, kind: ObjectKind): number {
  return [...world.objects()].filter((o) => o.owner === 1 && o.kind === kind).length;
}

/** How many walls of any height slot 1 owns. */
function ownedWalls(world: World): number {
  return WALK_WALLS.reduce((sum, kind) => sum + owned(world, kind), 0);
}

/** Slot 1's gathering buildings. */
function gatherers(world: World): number {
  return [...world.objects()].filter((o) => o.owner === 1 && OBJECT_KINDS[o.kind].gathering).length;
}

/** True when every tile of `ring` and its Towers holds an own Wall, Gate or Tower. */
function standing(world: World, ring: WallRing): boolean {
  const towerTiles = ring.towers.flatMap((t) => [...Footprint.of(ObjectKind.Tower, t.tx, t.ty).tiles()]);
  return [...ring.tiles(), ...towerTiles].every((tile) => {
    const object = world.objectAt(tile.tx, tile.ty);
    return object !== undefined && object.owner === 1 && CASTLE.includes(object.kind);
  });
}

/** Slot 1's inner ring: `WallRing.around` finds it again while its own pieces stand on it; null before a Keep stands. */
function standingRing(world: World): WallRing | null {
  return WallRing.around(world, readRealm(world, 1));
}

/** The outer ward of slot 1's castle, planned again over its standing pieces. */
function wardOf(world: World, ring: WallRing): OuterWard {
  const ward = new WardPlanner(world, readRealm(world, 1), ring).plan();
  expect(ward).not.toBeNull();
  return ward!;
}

/** The steps of `ward` that slot 1 has not built. */
function missing(world: World, ward: OuterWard): WardStep[] {
  return ward.steps.filter((step) => {
    const tiles = step.type === 'run' ? step.tiles : [step];
    return !tiles.every((t) => {
      const object = world.objectAt(t.tx, t.ty);
      return object?.owner === 1 && (step.type === 'run' ? hasWallWalk(object.kind) : object.kind === step.kind);
    });
  });
}

/** Runs a peaceful Hard computer on `aiWorld()` until its ring stands (at most 12000 ticks); returns the ring. */
function hardUntilRing(world: World, player: ComputerPlayer, inbox: CommandSink): WallRing {
  while (world.tickCount < 12000) {
    runWithComputers(world, inbox, [player], 100);
    const ring = standingRing(world);
    if (ring !== null && standing(world, ring)) return ring;
  }
  const stone = world.economyOf(1)!.amount(ResourceKind.Stone);
  throw new Error(`no ring by ${world.tickCount}: stone ${stone}, walls ${ownedWalls(world)}`);
}

/** The walkable tile inside `ring` nearest its north-west corner. */
function insideTile(world: World, ring: WallRing): TileCoord {
  for (let ty = ring.y0 + 1; ty < ring.y1; ty++) {
    for (let tx = ring.x0 + 1; tx < ring.x1; tx++) if (world.isWalkable(tx, ty)) return { tx, ty };
  }
  throw new Error('nothing walkable inside the ring');
}

/**
 * Spawns an own Spearman on the first walkable tile inside `ring` and orders it 10 tiles south of the ring (the Gate is
 * on the north side, so the way out goes round the ring); fails the test unless it arrives within 1200 ticks.
 */
function walkOut(world: World, ring: WallRing, inbox: CommandSink): void {
  const from = insideTile(world, ring);
  const soldier = world.spawnUnit(1, UnitKind.Spearman, from.tx, from.ty);
  const to = { tx: Math.floor((ring.x0 + ring.x1) / 2), ty: ring.y1 + 10 };
  expect(world.isWalkable(to.tx, to.ty)).toBe(true);
  const ordered = inbox.submit(world, 1, { type: 'orderMove', unitIds: [soldier.id], tx: to.tx, ty: to.ty });
  expect(ordered).toMatchObject({ ok: true });
  for (let i = 0; i < 1200; i++) {
    world.tick();
    const unit = world.unitById(soldier.id)!;
    if (unit.tx === to.tx && unit.ty === to.ty) return;
  }
  const unit = world.unitById(soldier.id)!;
  throw new Error(`soldier at (${unit.tx}, ${unit.ty}), not at (${to.tx}, ${to.ty})`);
}

describe('the Hard computer castle', () => {
  // One run shared by the first two tests: the ring is checked, then a soldier walks out of it.
  const world = aiWorld();
  const inbox = new LocalInbox();
  let ring: WallRing;
  beforeAll(() => {
    ring = hardUntilRing(world, new ComputerPlayer(1, peaceful('hard'), 7), inbox);
  }, 120_000);

  it('by tick 12000 rings its Keep: every ring tile an own piece, with its Gate and both Towers', () => {
    expect(standing(world, ring)).toBe(true);
    expect(world.objectAt(ring.gate.tx, ring.gate.ty)?.kind).toBe(ObjectKind.Gate);
    for (const tower of ring.towers) expect(world.objectAt(tower.tx, tower.ty)?.kind).toBe(ObjectKind.Tower);
  });

  it('lets an own soldier inside walk out through the Gate to a tile 10 tiles beyond the ring', () => {
    walkOut(world, ring, inbox);
  });

  it('rebuilds a lost Wall and a lost Tower of its finished ring', () => {
    const world = aiWorld();
    const inbox = new LocalInbox();
    const player = new ComputerPlayer(1, peaceful('hard'), 7);
    const ring = hardUntilRing(world, player, inbox);
    const south = world.objectAt(Math.floor((ring.x0 + ring.x1) / 2), ring.y1)!;
    const tower = world.objectAt(ring.towers[0]!.tx, ring.towers[0]!.ty)!;
    expect([south.kind, tower.kind]).toEqual([ObjectKind.LowWall, ObjectKind.Tower]);
    for (const lost of [south, tower]) {
      expect(world.apply({ type: 'demolish', objectId: lost.id }, 1)).toMatchObject({ ok: true });
    }
    expect(standing(world, ring)).toBe(false);
    runWithComputers(world, inbox, [player], 600);
    expect(standing(world, ring)).toBe(true);
  }, 60_000);

  it('on Medium and Easy builds gated walls while keeping an exit', () => {
    for (const level of ['easy', 'medium'] as const) {
      const world = aiWorld();
      const inbox = new RecordingInbox();
      runWithComputers(world, inbox, [new ComputerPlayer(1, peaceful(level), 7)], 9000);
      expect(owned(world, ObjectKind.Barracks)).toBeGreaterThan(0);
      expect(ownedWalls(world)).toBeGreaterThan(0);
      expect(owned(world, ObjectKind.Gate)).toBe(1);
      expect(keepReachesBorder(world, 1)).toBe(true);
    }
  }, 60_000);

  // The forest world, so wood (not the walls) never holds back building and training.
  it('on a home crowded with Hovels finds no ring, gives up after wallAttempts, goes on building and training', () => {
    const world = aiWorld({ forest: true });
    openSlot(world, 1);
    // The Keep span tx 92..95, so margins 2..6 put the east side at tx 97..101.
    for (const tx of [97, 99, 101]) {
      const placed = world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx, ty: 95 }, 1);
      expect(placed.ok ? 'ok' : placed.reason).toBe('ok');
    }
    expect(WallRing.around(world, readRealm(world, 1))).toBeNull();
    const inbox = new RecordingInbox();
    const buildingsBefore = [...world.objects()].filter((o) => o.owner === 1).length;
    const span = AI_CONFIG.dropRetryTicks * (AI_CONFIG.wallAttempts + 1) + 3000;
    runWithComputers(world, inbox, [new ComputerPlayer(1, peaceful('hard'), 7)], span);
    expect(inbox.sent.filter(isCastleCommand)).toEqual([]);
    expect([...world.objects()].filter((o) => o.owner === 1).length).toBeGreaterThan(buildingsBefore + 5);
    expect(owned(world, ObjectKind.Barracks)).toBeGreaterThan(0);
    expect([...world.units()].filter((u) => u.owner === 1).length).toBeGreaterThanOrEqual(8);
  }, 60_000);
});

/** The tick of the long peaceful game's end, and the stretch before it in which income must still come in. */
const LONG_GAME = { end: 21000, lastStretch: 3000 } as const;

// The forest world supplies enough wood for sustained expansion with or without walls.
describe('the Hard computer castle after a long peaceful game', () => {
  const world = aiWorld({ forest: true });
  const inbox = new RecordingInbox();
  const player = new ComputerPlayer(1, peaceful('hard'), 7);
  let ring: WallRing;
  let gatherersAtRing = 0;
  /** Wood and stone rises (deliveries) in the last `LONG_GAME.lastStretch` ticks, sampled every 10 ticks. */
  let lateRises = 0;
  beforeAll(() => {
    ring = hardUntilRing(world, player, inbox);
    gatherersAtRing = gatherers(world);
    const economy = world.economyOf(1)!;
    const stores = (): number[] => [economy.amount(ResourceKind.Wood), economy.amount(ResourceKind.Stone)];
    let last = stores();
    // Hard first fills its army (24 by about tick 11000), then spends on gathering buildings again.
    while (world.tickCount < LONG_GAME.end) {
      runWithComputers(world, inbox, [player], 10);
      const now = stores();
      if (world.tickCount > LONG_GAME.end - LONG_GAME.lastStretch && now.some((n, i) => n > last[i]!)) lateRises++;
      last = now;
    }
  }, 120_000);

  it('keeps adding gathering buildings after the ring stands, none on the ring', () => {
    expect(gatherers(world)).toBeGreaterThan(gatherersAtRing);
    for (const object of world.objects()) {
      if (object.owner !== 1 || CASTLE.includes(object.kind)) continue;
      for (const tile of Footprint.of(object.kind, object.tx, object.ty).tiles()) {
        expect(ring.holds(tile.tx, tile.ty)).toBe(false);
      }
    }
  });

  it('upgrades its Keep, researches high walls and raises its whole ring to them', () => {
    expect(owned(world, ObjectKind.LowWall)).toBe(0);
    expect(owned(world, ObjectKind.Wall)).toBeGreaterThan(0);
    expect(standing(world, ring)).toBe(true);
  });

  it('stands a whole outer ward round the ring: walls in sections, 8 more Gates and at least 7 more Towers', () => {
    const ward = wardOf(world, ring);
    expect(missing(world, ward)).toEqual([]);
    // Trees of the forest stand where the other two Towers would go.
    expect(ward.towers.length).toBeGreaterThanOrEqual(7);
    expect(owned(world, ObjectKind.Tower)).toBe(2 + ward.towers.length);
    expect(owned(world, ObjectKind.Gate)).toBe(9);
  });

  it('fills the castle: every farm, Barracks, workshop and smithy inside the walls, each on its own plot', () => {
    const { ward, town } = player['brain']['castle'].reserved()!;
    const inside = [...world.objects()].filter(
      (o) => o.owner === 1 && !CASTLE.includes(o.kind) && ![ObjectKind.Stairs, ObjectKind.Keep, ObjectKind.WoodcutterHut].some((kind) => kind === o.kind) && inBox(ward!.box, o.tx, o.ty),
    );
    // A Woodcutter hut may stand on spare ground inside, to fell the trees left on the walls.
    for (const { kind, tx, ty } of inside) {
      expect(town.plots.some((plot) => plot.kind === kind && plot.ground.tx === tx && plot.ground.ty === ty), `kind ${kind} at ${tx}, ${ty}`).toBe(true);
    }
    for (const kind of [ObjectKind.WheatFarm, ObjectKind.Barracks, ObjectKind.SiegeWorkshop, ObjectKind.Blacksmith, ObjectKind.Armourer]) {
      expect(inside.filter((o) => o.kind === kind).length, `kind ${kind}`).toBe(owned(world, kind));
    }
  });

  it('never pulls down or loses a building of its own to make room', () => {
    expect(inbox.sent.filter(({ type }) => type === 'demolish')).toEqual([]);
    const placed = inbox.sent.filter((c) => c.type === 'placeBuilding' && !CASTLE.includes(c.kind));
    const standing = [...world.objects()].filter((o) => o.owner === 1 && !CASTLE.includes(o.kind));
    expect(standing.length).toBe(placed.length);
  });

  it('builds every structure that needs no technology, but for low walls it has raised and dividing walls, and delivers goods from the entire iron supply chain', () => {
    for (const kind of Object.values(ObjectKind)) {
      if (kind === ObjectKind.LowWall || kind === ObjectKind.ThinWall) continue;
      if (OBJECT_KINDS[kind].buildable && technologyForBuilding(kind) === null) expect(owned(world, kind), `kind ${kind}`).toBeGreaterThan(0);
    }
    const economy = world.economyOf(1)!;
    for (const kind of [ResourceKind.Iron, ResourceKind.Swords, ResourceKind.Armour]) {
      expect(economy.amount(kind), `resource ${kind}`).toBeGreaterThan(0);
    }
  });

  it('its workers sustain income until stores fill', () => {
    const economy = world.economyOf(1)!;
    const full = [ResourceKind.Wood, ResourceKind.Stone].every(k => economy.amount(k) === economy.capacity(k));
    expect(lateRises > 0 || full).toBe(true);
  });

  it('keeps workers connected to their workplaces and stores as the town fills up', () => {
    for (const building of readRealm(world, 1).buildings) {
      expect(world.productionState(building.id)?.status, `building ${building.id}`).not.toBe('workerCannotReach');
    }
  });

  it('its Keep still has an access tile with a path out of the home area', () => {
    expect(keepReachesBorder(world, 1)).toBe(true);
  });

  it('lets an own soldier inside the ring walk out through the Gate', () => {
    walkOut(world, ring, inbox);
  });
});

/** Slot 1's standing Towers, ascending id. */
function towers(world: World): MapObject[] {
  return [...world.objects()].filter((o) => o.owner === 1 && o.kind === ObjectKind.Tower);
}

/** Slot 1's living Archers. */
function archers(world: World): UnitView[] {
  return [...world.units()].filter((u) => u.owner === 1 && u.kind === UnitKind.Archer && u.hitPoints > 0);
}

/** The ids of slot 1's Archers standing on `tower`'s footprint, ascending. */
function archersOn(world: World, tower: MapObject): number[] {
  const footprint = Footprint.of(ObjectKind.Tower, tower.tx, tower.ty);
  return archers(world).filter((u) => footprint.covers(u.tx, u.ty)).map((u) => u.id);
}

/** The Towers beside the outer Gate, which are manned first. */
function gateTowers(world: World): (MapObject | undefined)[] {
  const ring = standingRing(world);
  if (ring === null) return [undefined];
  const first = wardOf(world, ring).towers.slice(0, AI_CONFIG.towersManned);
  return first.map(({ tx, ty }) => towers(world).find((t) => t.tx === tx && t.ty === ty));
}

/** True when each of `posts` has `AI_CONFIG.towerArchers` own Archers on it. */
function manned(world: World, posts: readonly MapObject[]): boolean {
  return posts.every((t) => archersOn(world, t).length === AI_CONFIG.towerArchers);
}

/** Runs `player` until the Towers by its outer Gate stand and slot 1 has ≥ 4 Archers (at most to tick `until`). */
function untilTowersAndArchers(world: World, player: ComputerPlayer, inbox: LocalInbox, until: number): void {
  while (gateTowers(world).includes(undefined) || archers(world).length < 4) {
    if (world.tickCount >= until) {
      throw new Error(`tick ${world.tickCount}: ${towers(world).length} towers, ${archers(world).length} archers`);
    }
    runWithComputers(world, inbox, [player], 10);
  }
}

/** Runs `player` until `posts` are manned, at most `ticks` ticks; returns the ticks it took. */
function untilManned(world: World, player: ComputerPlayer, inbox: LocalInbox, posts: readonly MapObject[], ticks: number): number {
  const start = world.tickCount;
  while (!manned(world, posts)) {
    if (world.tickCount - start >= ticks) {
      const on = posts.map((t) => archersOn(world, t).length);
      throw new Error(`not manned after ${world.tickCount - start} ticks: ${on.join(', ')} on the towers`);
    }
    runWithComputers(world, inbox, [player], 10);
  }
  return world.tickCount - start;
}

/** True when some slot 1 soldier is ordered at a building of slot 0. */
function attacking(world: World): boolean {
  return [...world.units()].some(
    (u) => u.owner === 1 && u.order === 'attack' && u.target?.type === 'building' &&
      world.objectById(u.target.id)?.owner === 0,
  );
}

describe('the Hard computer tower archers', () => {
  it('posts 2 Archers on each Tower by the outer Gate within 600 ticks; they stay up while an attack group marches out', () => {
    const world = aiWorld({ forest: true });
    const inbox = new LocalInbox();
    const player = new ComputerPlayer(1, AI_CONFIG.levels.hard, 7);
    untilTowersAndArchers(world, player, inbox, 20000);
    const posts = gateTowers(world).map((tower) => tower!);
    expect(untilManned(world, player, inbox, posts, 600)).toBeLessThanOrEqual(600);
    const posted = posts.map((t) => archersOn(world, t));
    let marched = false;
    for (let i = 0; i < 400 && !(marched && i > 60); i++) {
      runWithComputers(world, inbox, [player], 10);
      marched ||= attacking(world);
      expect(posts.map((t) => archersOn(world, t))).toEqual(posted);
    }
    expect(marched).toBe(true);
  }, 60_000);

  it('replaces a posted Archer that is killed', () => {
    const world = aiWorld({ forest: true });
    const inbox = new LocalInbox();
    const player = new ComputerPlayer(1, peaceful('hard'), 7);
    untilTowersAndArchers(world, player, inbox, 20000);
    const posts = gateTowers(world).map((tower) => tower!);
    untilManned(world, player, inbox, posts, 600);
    const tower = posts[0]!;
    const killed = archersOn(world, tower)[0]!;
    (world.unitById(killed) as Unit).hitPoints = 0;
    world.tick();
    expect(world.unitById(killed)).toBeUndefined();
    untilManned(world, player, inbox, posts, 600);
    expect(archersOn(world, tower)).not.toContain(killed);
  }, 60_000);
});

/** True for a wall line or the placing of a Gate or Tower. */
function isCastleCommand(command: WorldCommand): boolean {
  if (command.type === 'placeWallLine') return true;
  return command.type === 'placeBuilding' && (command.kind === ObjectKind.Gate || command.kind === ObjectKind.Tower);
}
