import { describe, expect, it } from 'vitest';
import { CommandInbox } from '../src/multiplayer/CommandInbox';
import { ObjectKind } from '../src/sim/ObjectKind';
import type { WorldCommand } from '../src/sim/WorldCommand';
import { matchWorld } from './matchWorld';

const KEEP_AT_92: WorldCommand = { type: 'placeBuilding', kind: ObjectKind.Keep, tx: 92, ty: 92 };

describe('CommandInbox', () => {
  it('applies as the given slot', () => {
    const world = matchWorld();
    const result = new CommandInbox().submit(world, 1, { type: 'placeBuilding', kind: ObjectKind.Keep, tx: 92, ty: 92 });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.object.owner).toBe(1);
  });

  it('logs commands with their tick, failures too', () => {
    const world = matchWorld();
    for (let i = 0; i < 3; i++) world.tick();
    const inbox = new CommandInbox();
    const bad: WorldCommand = { type: 'demolish', objectId: 99999 };
    expect(inbox.submit(world, 1, KEEP_AT_92).ok).toBe(true);
    expect(inbox.submit(world, 0, bad).ok).toBe(false);
    expect(inbox.log).toEqual([
      { slot: 1, command: KEEP_AT_92, tick: 3 },
      { slot: 0, command: bad, tick: 3 },
    ]);
  });

  it('clear empties the log', () => {
    const world = matchWorld();
    const inbox = new CommandInbox();
    inbox.submit(world, 0, { type: 'demolish', objectId: 1 });
    inbox.clear();
    expect(inbox.log).toEqual([]);
  });
});
