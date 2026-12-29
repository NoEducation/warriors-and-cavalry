import { describe, expect, it, vi } from 'vitest';
import { AI_CONFIG, type LevelProfile } from '../src/ai/ai-config';
import { ComputerPlayer } from '../src/ai/computer-player';
import { SiteFinder } from '../src/ai/site-finder';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { ObjectKind } from '../src/sim/object-kind';
import { ResourceKind } from '../src/sim/resource-kind';
import type { World } from '../src/sim/world';
import { aiWorld, runWithComputers } from './ai-world';
import { matchWorld, openSlot, openSlotZero, warSetup } from './match-world';

/** How many buildings of `kind` slot 1 owns. */
function owned(world: World, kind: ObjectKind): number {
  return [...world.objects()].filter((o) => o.owner === 1 && o.kind === kind).length;
}

/** A medium computer for slot 1 and the inbox it submits to. */
function medium(): { player: ComputerPlayer; inbox: LocalInbox } {
  return { player: new ComputerPlayer(1, AI_CONFIG.levels.medium, 7), inbox: new LocalInbox() };
}

describe('the computer economy', () => {
  it('on Hard uses a remote forest and keeps expanding without mineral deposits', () => {
    const world = openSlotZero(matchWorld(warSetup()));
    for (let ty = 80; ty < 100; ty++) world.spawn(ObjectKind.Tree, 50, ty);
    const player = new ComputerPlayer(1, peaceful('hard'), 7);
    runWithComputers(world, new LocalInbox(), [player], 9000);
    expect(owned(world, ObjectKind.WoodcutterHut)).toBeGreaterThanOrEqual(3);
    expect(owned(world, ObjectKind.WheatFarm)).toBeGreaterThanOrEqual(2);
    expect(owned(world, ObjectKind.Barracks)).toBeGreaterThan(0);
    expect(owned(world, ObjectKind.IronMine)).toBe(0);
    expect(owned(world, ObjectKind.Blacksmith)).toBe(0);
    expect(owned(world, ObjectKind.Armourer)).toBe(0);
  }, 30_000);

  it('ends its opening well before the opening time runs out', () => {
    const world = aiWorld();
    const { player, inbox } = medium();
    runWithComputers(world, inbox, [player], 300);
    expect(world.openingOf(1)?.phase).toBe('playing');
  });

  it('by tick 4500 owns 2+ woodcutter huts, a wheat farm, 1 quarry and a hovel', () => {
    const world = aiWorld();
    const { player, inbox } = medium();
    runWithComputers(world, inbox, [player], 4500);
    expect(owned(world, ObjectKind.WoodcutterHut)).toBeGreaterThanOrEqual(2);
    expect(owned(world, ObjectKind.WheatFarm)).toBeGreaterThanOrEqual(1);
    expect(owned(world, ObjectKind.Quarry)).toBe(1);
    expect(owned(world, ObjectKind.Hovel)).toBeGreaterThanOrEqual(1);
  });

  it('rebuilds a demolished woodcutter hut within 600 ticks', () => {
    const world = aiWorld();
    const { player, inbox } = medium();
    runWithComputers(world, inbox, [player], 3000);
    const before = owned(world, ObjectKind.WoodcutterHut);
    const hut = [...world.objects()].find((o) => o.owner === 1 && o.kind === ObjectKind.WoodcutterHut)!;
    expect(world.apply({ type: 'demolish', objectId: hut.id }, 1).ok).toBe(true);
    expect(owned(world, ObjectKind.WoodcutterHut)).toBe(before - 1);
    runWithComputers(world, inbox, [player], 600);
    expect(owned(world, ObjectKind.WoodcutterHut)).toBeGreaterThanOrEqual(before);
    const huts = [...world.objects()].filter((o) => o.owner === 1 && o.kind === ObjectKind.WoodcutterHut);
    expect(huts.some((o) => o.id > hut.id)).toBe(true);
  });

  it('keeps a working woodcutter hut when the trees are far away', () => {
    const world = aiWorld();
    const { player, inbox } = medium();
    openSlot(world, 1);
    const placed = world.apply({ type: 'placeBuilding', kind: ObjectKind.WoodcutterHut, tx: 120, ty: 100 }, 1);
    expect(placed.ok ? 'ok' : placed.reason).toBe('ok');
    const hutId = placed.ok ? placed.object.id : -1;
    runWithComputers(world, inbox, [player], 600);
    expect(world.objectById(hutId)?.kind).toBe(ObjectKind.WoodcutterHut);
    expect(owned(world, ObjectKind.WoodcutterHut)).toBeGreaterThanOrEqual(2);
  });

  it('drops a Quarry step that can never be placed and builds the Hovel after it', () => {
    const world = aiWorld({ quarryGround: false });
    const { player, inbox } = medium();
    runWithComputers(world, inbox, [player], 3000);
    expect(world.openingOf(1)?.phase).toBe('playing');
    expect(owned(world, ObjectKind.Quarry)).toBe(0);
    expect(owned(world, ObjectKind.Hovel)).toBeGreaterThanOrEqual(1);
  });
});

/** The first tick (sampled every 20) by which slot 1 owns `count` buildings of `kind` within `limit` ticks, or null. */
function tickOf(world: World, player: ComputerPlayer, kind: ObjectKind, count: number, limit: number): number | null {
  const inbox = new LocalInbox();
  while (world.tickCount < limit) {
    if (owned(world, kind) >= count) return world.tickCount;
    runWithComputers(world, inbox, [player], 20);
  }
  return null;
}

describe('the computer economy without quarry ground', () => {
  it('passes the Quarry step over at once and builds the rest as early as with a Quarry', () => {
    const medium = AI_CONFIG.levels.medium;
    const withQuarry = aiWorld();
    const without = aiWorld({ quarryGround: false });
    const hovel = [withQuarry, without].map((w) =>
      tickOf(w, new ComputerPlayer(1, medium, 7), ObjectKind.Hovel, 1, 6000),
    );
    expect(hovel[0]).not.toBeNull();
    expect(hovel[1]).not.toBeNull();
    expect(hovel[1]!).toBeLessThanOrEqual(hovel[0]! + 200);
    const barracks = [aiWorld(), aiWorld({ quarryGround: false })].map((w) =>
      tickOf(w, new ComputerPlayer(1, medium, 7), ObjectKind.Barracks, medium.barracks, 9000),
    );
    expect(barracks[0]).not.toBeNull();
    expect(barracks[1]).not.toBeNull();
    expect(barracks[1]!).toBeLessThanOrEqual(barracks[0]! + 200);
  }, 120_000);

  it('never searches for a Quarry again once it found no quarry ground', () => {
    const world = aiWorld({ quarryGround: false, forest: true });
    const player = new ComputerPlayer(1, AI_CONFIG.levels.medium, 7);
    const inbox = new LocalInbox();
    runWithComputers(world, inbox, [player], 3000);
    expect(world.openingOf(1)?.phase).toBe('playing');
    const find = vi.spyOn(SiteFinder.prototype, 'find');
    runWithComputers(world, inbox, [player], 2 * AI_CONFIG.dropRetryTicks + 200);
    const quarrySearches = find.mock.calls.filter(([, kind]) => kind === ObjectKind.Quarry).length;
    find.mockRestore();
    expect(quarrySearches).toBe(0);
  }, 120_000);
});

describe('the computer economy with quarry ground far away', () => {
  it.each(['easy', 'medium', 'hard'] as const)('on %s builds a Barracks, then a Quarry there, and gets stone from it', (level) => {
    const world = aiWorld({ farQuarry: true });
    const player = new ComputerPlayer(1, { ...AI_CONFIG.levels[level], firstAttackTick: 1_000_000, attackDeadlineTicks: 1_000_000 }, 7);
    const inbox = new LocalInbox();
    runWithComputers(world, inbox, [player], 6000);
    const quarry = [...world.objects()].find((o) => o.owner === 1 && o.kind === ObjectKind.Quarry);
    const barracks = [...world.objects()].find((o) => o.owner === 1 && o.kind === ObjectKind.Barracks);
    expect(quarry?.ty).toBeLessThan(46);
    expect(barracks!.id).toBeLessThan(quarry!.id);
    expect(world.productionState(quarry!.id)?.status).toMatch(/working|storageFull/);
  }, 60_000);
});

describe('the computer economy after a drop', () => {
  it('tries a dropped Wheat farm again once its ground is free, within dropRetryTicks', () => {
    const world = aiWorld({ farmPatchOnly: true });
    openSlot(world, 1);
    // A Hovel in the middle of the only Grass patch: no 4 × 4 farm fits anywhere until it is demolished.
    const blocker = world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 114, ty: 114 }, 1);
    if (blocker.ok !== true) throw new Error(`blocker not placed: ${blocker.reason}`);
    const { player, inbox } = medium();
    runWithComputers(world, inbox, [player], 800); // the farm search is exhausted and the step dropped by now
    expect(owned(world, ObjectKind.WheatFarm)).toBe(0);
    expect(world.apply({ type: 'demolish', objectId: blocker.object.id }, 1).ok).toBe(true);
    runWithComputers(world, inbox, [player], AI_CONFIG.dropRetryTicks + 400);
    expect(owned(world, ObjectKind.WheatFarm)).toBe(1);
  });
});

/** Ids of slot 1's buildings of `kind` newer than `id`. */
function newer(world: World, kind: ObjectKind, id: number): number[] {
  return [...world.objects()].filter((o) => o.owner === 1 && o.kind === kind && o.id > id).map((o) => o.id);
}

/** Demolishes slot 1's lowest-id Woodcutter hut and returns the highest object id then: newer ids came after. */
function demolishHut(world: World): number {
  const objects = [...world.objects()];
  const hut = objects.find((o) => o.owner === 1 && o.kind === ObjectKind.WoodcutterHut)!;
  const result = world.apply({ type: 'demolish', objectId: hut.id }, 1);
  expect(result.ok ? 'ok' : result.reason).toBe('ok');
  return Math.max(...objects.map((o) => o.id));
}

/** `level`'s profile never attacking, so the match lasts while it rebuilds. */
function peaceful(level: 'easy' | 'hard'): LevelProfile {
  return { ...AI_CONFIG.levels[level], firstAttackTick: 1_000_000, attackDeadlineTicks: 1_000_000 };
}

describe('the computer rebuilding at the pace of its level', () => {
  it('on easy places no new woodcutter hut for rebuildDelayTicks after losing one, then rebuilds it', () => {
    const easy = peaceful('easy');
    const world = aiWorld();
    const player = new ComputerPlayer(1, easy, 7);
    const inbox = new LocalInbox();
    // By 4500 its army is trained and wood gathers, so only the delay holds the rebuilt hut back, not its price.
    runWithComputers(world, inbox, [player], 4500);
    const mark = demolishHut(world);
    for (let ticks = 0; ticks < easy.rebuildDelayTicks; ticks += 10) {
      runWithComputers(world, inbox, [player], 10);
      expect(newer(world, ObjectKind.WoodcutterHut, mark)).toEqual([]);
    }
    runWithComputers(world, inbox, [player], 400);
    expect(newer(world, ObjectKind.WoodcutterHut, mark).length).toBeGreaterThan(0);
  });

  it('on hard places a demolished woodcutter hut again within 100 ticks', () => {
    const world = aiWorld({ forest: true });
    const player = new ComputerPlayer(1, peaceful('hard'), 7);
    const inbox = new LocalInbox();
    // Let the brain see the minimum, then collect enough wood to replace a lost hut without expanding first.
    openSlot(world, 1);
    for (const tx of [94, 97, 100]) {
      expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.WoodcutterHut, tx, ty: 107 }, 1).ok).toBe(true);
    }
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 102, ty: 107 }, 1).ok).toBe(true);
    runWithComputers(world, inbox, [player], 2);
    expect(owned(world, ObjectKind.WoodcutterHut)).toBe(3);
    for (let i = 0; i < 1000 && world.economyOf(1)!.amount(ResourceKind.Wood) < 20; i++) world.tick();
    expect(world.economyOf(1)!.amount(ResourceKind.Wood)).toBeGreaterThanOrEqual(20);
    const mark = demolishHut(world);
    runWithComputers(world, inbox, [player], 100);
    expect(newer(world, ObjectKind.WoodcutterHut, mark).length).toBeGreaterThan(0);
  });

  it('on easy goes on with its other opening steps while a lost hut is held', () => {
    const easy = AI_CONFIG.levels.easy;
    const world = aiWorld();
    const player = new ComputerPlayer(1, easy, 7);
    const inbox = new LocalInbox();
    while (owned(world, ObjectKind.WoodcutterHut) === 0) runWithComputers(world, inbox, [player], 1);
    expect(owned(world, ObjectKind.WheatFarm) + owned(world, ObjectKind.Hovel)).toBe(0);
    runWithComputers(world, inbox, [player], easy.thinkTicks); // one think sees the hut standing
    const mark = demolishHut(world);
    runWithComputers(world, inbox, [player], easy.rebuildDelayTicks - 2 * easy.thinkTicks);
    expect(newer(world, ObjectKind.WoodcutterHut, mark)).toEqual([]);
    expect(owned(world, ObjectKind.WheatFarm)).toBeGreaterThanOrEqual(1);
    expect(owned(world, ObjectKind.Hovel)).toBeGreaterThanOrEqual(1);
  });
});

describe('the computer storage', () => {
  it('keeps one Keep over a long game with full stores', () => {
    const world = aiWorld({ forest: true });
    const peaceful = { ...AI_CONFIG.levels.medium, firstAttackTick: 1_000_000, attackDeadlineTicks: 1_000_000 };
    const player = new ComputerPlayer(1, peaceful, 7);
    runWithComputers(world, new LocalInbox(), [player], 24_000);
    expect(world.outcome.phase).toBe('playing');
    const economy = world.economyOf(1)!;
    expect(economy.amount(ResourceKind.Stone) * 10).toBeGreaterThanOrEqual(9 * economy.capacity(ResourceKind.Stone));
    expect(owned(world, ObjectKind.Keep)).toBe(1);
  }, 120_000);
});
