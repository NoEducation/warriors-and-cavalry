import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { ComputerPlayer } from '../src/ai/computer-player';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { ObjectKind } from '../src/sim/object-kind';
import type { World } from '../src/sim/world';
import { aiWorld, runWithComputers } from './ai-world';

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

  it('drops a Quarry step that can never be placed and builds the Hovel after it', () => {
    const world = aiWorld(false);
    const { player, inbox } = medium();
    runWithComputers(world, inbox, [player], 3000);
    expect(world.openingOf(1)?.phase).toBe('playing');
    expect(owned(world, ObjectKind.Quarry)).toBe(0);
    expect(owned(world, ObjectKind.Hovel)).toBeGreaterThanOrEqual(1);
  });
});
