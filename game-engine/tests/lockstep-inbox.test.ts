import { describe, expect, it } from 'vitest';
import { LockstepInbox } from '../src/multiplayer/lockstep-inbox';
import { TurnBuffer } from '../src/multiplayer/turn-buffer';
import { ObjectKind } from '../src/sim/object-kind';
import type { CommandFailure, WorldCommand } from '../src/sim/world-command';
import { matchWorld } from './match-world';

const SETTINGS = { ticksPerTurn: 2, inputDelayTurns: 2, checksumEveryTurns: 10 };
const KEEP_0: WorldCommand = { type: 'placeBuilding', kind: ObjectKind.Keep, tx: 22, ty: 22 };
const KEEP_1: WorldCommand = { type: 'placeBuilding', kind: ObjectKind.Keep, tx: 92, ty: 92 };
const BAD: WorldCommand = { type: 'demolish', objectId: 99999 };

/** Runs `world` to tick `tick` (before any command is due). */
function runTo(world: ReturnType<typeof matchWorld>, tick: number): void {
  while (world.tickCount < tick) world.tick();
}

describe('LockstepInbox', () => {
  it('does not apply home commands at submit: sends them on and answers pending', () => {
    const world = matchWorld();
    const sent: WorldCommand[] = [];
    const inbox = new LockstepInbox(new TurnBuffer(SETTINGS), (command) => sent.push(command));
    expect(inbox.submit(world, 0, KEEP_0)).toEqual({ ok: 'pending' });
    expect(sent).toEqual([KEEP_0]);
    expect([...world.objects()]).toEqual([]);
    expect(inbox.log).toEqual([]);
  });

  it('refuses a command for another slot than the home slot', () => {
    const world = matchWorld();
    const inbox = new LockstepInbox(new TurnBuffer(SETTINGS), () => {});
    expect(() => inbox.submit(world, 1, KEEP_1)).toThrow(RangeError);
  });

  it('applies due turn commands as their slots, in order, and logs them', () => {
    const world = matchWorld();
    const buffer = new TurnBuffer(SETTINGS);
    const inbox = new LockstepInbox(buffer, () => {});
    buffer.receive({ number: 0, commands: [{ slot: 1, command: KEEP_1 }, { slot: 0, command: KEEP_0 }] });
    runTo(world, 4);
    inbox.applyDue(world);
    const owners = [...world.objects()].map((object) => object.owner);
    expect(owners.sort()).toEqual([0, 1]);
    expect(inbox.log).toEqual([
      { slot: 1, command: KEEP_1, tick: 4 },
      { slot: 0, command: KEEP_0, tick: 4 },
    ]);
  });

  it('applies nothing at a tick nothing is due', () => {
    const world = matchWorld();
    const buffer = new TurnBuffer(SETTINGS);
    const inbox = new LockstepInbox(buffer, () => {});
    buffer.receive({ number: 0, commands: [{ slot: 0, command: KEEP_0 }] });
    runTo(world, 3);
    inbox.applyDue(world);
    expect([...world.objects()]).toEqual([]);
  });

  it('reports a failed home command to the failure listener, not another slot’s', () => {
    const world = matchWorld();
    const buffer = new TurnBuffer(SETTINGS);
    const inbox = new LockstepInbox(buffer, () => {});
    const failures: [WorldCommand, CommandFailure][] = [];
    inbox.onHomeFailure((command, result) => failures.push([command, result]));
    buffer.receive({ number: 0, commands: [{ slot: 1, command: BAD }, { slot: 0, command: BAD }, { slot: 0, command: KEEP_0 }] });
    runTo(world, 4);
    inbox.applyDue(world);
    expect(failures).toEqual([[BAD, { ok: false, reason: 'UnknownObject' }]]);
  });

  it('clear empties the log', () => {
    const world = matchWorld();
    const buffer = new TurnBuffer(SETTINGS);
    const inbox = new LockstepInbox(buffer, () => {});
    buffer.receive({ number: 0, commands: [{ slot: 0, command: KEEP_0 }] });
    runTo(world, 4);
    inbox.applyDue(world);
    inbox.clear();
    expect(inbox.log).toEqual([]);
  });
});
