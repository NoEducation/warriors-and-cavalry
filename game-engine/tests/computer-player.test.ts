import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { type CommandSink, ComputerPlayer } from '../src/ai/computer-player';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import type { MatchSetup } from '../src/sim/match-setup';
import { ObjectKind } from '../src/sim/object-kind';
import type { World } from '../src/sim/world';
import type { WorldCommand } from '../src/sim/world-command';
import { aiWorld, runWithComputers } from './ai-world';
import { matchWorld, openSlotZero, warSetup } from './match-world';

/** An inbox that applies like a `LocalInbox` and remembers the tick of every submit. */
class SpyInbox implements CommandSink {
  public readonly ticks: number[] = [];
  private readonly inner = new LocalInbox();

  public submit(world: World, slot: number, command: WorldCommand): unknown {
    this.ticks.push(world.tickCount);
    return this.inner.submit(world, slot, command);
  }
}

/** A war match of slots 0, 1 and 2 on the flat map; slots 0 and 2 have their openings done, slot 1 has not. */
function threeSlotWorld(): World {
  const base = warSetup();
  const setup: MatchSetup = {
    ...base,
    homeAreas: [...base.homeAreas, { slot: 2, cx: 30, cy: 100, radius: 24 }],
    players: [0, 1, 2],
  };
  const world = openSlotZero(matchWorld(setup));
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 22, ty: 92 }, 2);
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Granary, tx: 27, ty: 92 }, 2);
  world.apply({ type: 'placeBuilding', kind: ObjectKind.Stockpile, tx: 22, ty: 97 }, 2);
  if (world.openingOf(2)?.phase !== 'playing') throw new Error('slot 2 opening not ended');
  return world;
}

describe('ComputerPlayer', () => {
  it('submits only on its think ticks', () => {
    const world = aiWorld();
    const player = new ComputerPlayer(1, AI_CONFIG.levels.medium, 7);
    const spy = new SpyInbox();
    runWithComputers(world, spy, [player], 1000);
    expect(spy.ticks.length).toBeGreaterThan(0);
    const think = AI_CONFIG.levels.medium.thinkTicks;
    for (const tick of spy.ticks) expect(tick % think).toBe(1 % think);
  });

  it('submits nothing once its slot is out while the match goes on', () => {
    const world = threeSlotWorld();
    for (let i = 0; i < 1800; i++) world.tick(); // slot 1 never builds: its opening is lost
    expect(world.outcome.out).toEqual([1]);
    expect(world.outcome.phase).toBe('playing');
    const player = new ComputerPlayer(1, AI_CONFIG.levels.medium, 7);
    const spy = new SpyInbox();
    runWithComputers(world, spy, [player], 200);
    expect(spy.ticks).toEqual([]);
  });

  it('submits nothing once the match has ended', () => {
    const world = aiWorld();
    for (let i = 0; i < 1800; i++) world.tick(); // slot 1's opening is lost, so slot 0 wins
    expect(world.outcome.phase).toBe('ended');
    const player = new ComputerPlayer(1, AI_CONFIG.levels.medium, 7);
    const spy = new SpyInbox();
    runWithComputers(world, spy, [player], 200);
    expect(spy.ticks).toEqual([]);
  });
});
