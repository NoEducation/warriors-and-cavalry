import { describe, expect, it, vi } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { ComputerPlayer } from '../src/ai/computer-player';
import { SiteFinder } from '../src/ai/site-finder';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { ObjectKind } from '../src/sim/object-kind';
import { ResourceKind } from '../src/sim/resource-kind';
import type { World } from '../src/sim/world';
import { aiWorld, runWithComputers } from './ai-world';
import { openSlot } from './match-world';

/** How many buildings of `kind` slot 1 owns. */
function owned(world: World, kind: ObjectKind): number {
  return [...world.objects()].filter((o) => o.owner === 1 && o.kind === kind).length;
}

/** A medium computer for slot 1 and the inbox it submits to. */
function medium(): { player: ComputerPlayer; inbox: LocalInbox } {
  return { player: new ComputerPlayer(1, AI_CONFIG.levels.medium, 7), inbox: new LocalInbox() };
}

describe('the computer economy', () => {
  it('ends its opening well before the opening time runs out', () => {
    const world = aiWorld();
    const { player, inbox } = medium();
    runWithComputers(world, inbox, [player], 300);
    expect(world.openingOf(1)?.phase).toBe('playing');
  });

  it('by tick 3000 owns 2+ woodcutter huts, a wheat farm, 1 quarry and a hovel', () => {
    const world = aiWorld();
    const { player, inbox } = medium();
    runWithComputers(world, inbox, [player], 3000);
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

  it('demolishes a woodcutter hut with no tree in its reach and builds one by the trees', () => {
    const world = aiWorld();
    const { player, inbox } = medium();
    openSlot(world, 1);
    const placed = world.apply({ type: 'placeBuilding', kind: ObjectKind.WoodcutterHut, tx: 120, ty: 100 }, 1);
    expect(placed.ok ? 'ok' : placed.reason).toBe('ok');
    const hutId = placed.ok ? placed.object.id : -1;
    runWithComputers(world, inbox, [player], 600);
    expect(world.objectById(hutId)).toBeUndefined();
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

describe('the computer storage', () => {
  it('keeps its Stockpiles and Granaries few over a long game with full stores', () => {
    const world = aiWorld({ forest: true });
    const peaceful = { ...AI_CONFIG.levels.medium, firstAttackTick: 1_000_000, attackDeadlineTicks: 1_000_000 };
    const player = new ComputerPlayer(1, peaceful, 7);
    runWithComputers(world, new LocalInbox(), [player], 24_000);
    expect(world.outcome.phase).toBe('playing');
    const economy = world.economyOf(1)!;
    expect(economy.amount(ResourceKind.Stone) * 10).toBeGreaterThanOrEqual(9 * economy.capacity(ResourceKind.Stone));
    expect(owned(world, ObjectKind.Stockpile)).toBeLessThanOrEqual(peaceful.storage.stockpiles);
    expect(owned(world, ObjectKind.Granary)).toBeLessThanOrEqual(peaceful.storage.granaries);
  }, 120_000);
});
