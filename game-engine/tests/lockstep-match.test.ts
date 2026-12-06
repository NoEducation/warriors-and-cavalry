import { describe, expect, it } from 'vitest';
import { type ChecksumReport, LockstepMatch } from '../src/multiplayer/lockstep-match';
import { LOCKSTEP_DEFAULTS } from '../src/multiplayer/lockstep-settings';
import { ObjectKind } from '../src/sim/object-kind';
import { worldChecksum } from '../src/sim/world-checksum';
import type { WorldCommand } from '../src/sim/world-command';
import { matchWorld } from './match-world';

const LIMITS = { owedTicks: 3, spareWindowTicks: 10, drainRate: 0.2, slackTicks: 5, catchUpTicks: 20 };
const KEEP_0: WorldCommand = { type: 'placeBuilding', kind: ObjectKind.Keep, tx: 22, ty: 22 };

function setup(): { match: LockstepMatch; sent: WorldCommand[]; reports: ChecksumReport[] } {
  const sent: WorldCommand[] = [];
  const reports: ChecksumReport[] = [];
  const match = new LockstepMatch(LOCKSTEP_DEFAULTS, {
    sendCommand: (command) => sent.push(command),
    reportChecksum: (report) => reports.push(report),
  });
  return { match, sent, reports };
}

/** Delivers empty turns from `match.lastTurn + 1` to `last`. */
function emptyTurns(match: LockstepMatch, last: number): void {
  for (let n = match.lastTurn + 1; n <= last; n++) match.receive({ number: n, commands: [] });
}

describe('LockstepMatch', () => {
  it('waits before turn 0 at D × T', () => {
    const { match } = setup();
    const world = matchWorld();
    expect(match.run(world, 10, LIMITS)).toBe(2);
    expect(world.tickCount).toBe(2);
    expect(match.run(world, 10, LIMITS)).toBe(0);
  });

  it('never runs past the gate', () => {
    const { match } = setup();
    const world = matchWorld();
    emptyTurns(match, 9);
    for (let frame = 0; frame < 50; frame++) {
      match.run(world, 3, LIMITS);
      expect(world.tickCount).toBeLessThanOrEqual(match.gateTick);
    }
    expect(world.tickCount).toBe(match.gateTick);
  });

  it('applies a turn’s commands just before their tick, home commands only from turns', () => {
    const { match, sent } = setup();
    const world = matchWorld();
    expect(match.inbox.submit(world, 0, KEEP_0)).toEqual({ ok: 'pending' });
    expect(sent).toEqual([KEEP_0]);
    match.receive({ number: 0, commands: [] });
    match.receive({ number: 1, commands: [{ slot: 0, command: KEEP_0 }] });
    match.run(world, 3, LIMITS);
    expect(world.tickCount).toBe(3);
    expect([...world.objects()]).toEqual([]);
    match.run(world, 1, LIMITS);
    expect([...world.objects()].map((object) => object.kind)).toEqual([ObjectKind.Keep]);
    expect(match.inbox.log).toEqual([{ slot: 0, command: KEEP_0, tick: 3 }]);
  });

  it('reports the world checksum every checksumEveryTurns × T ticks', () => {
    const { match, reports } = setup();
    const world = matchWorld();
    const reference = matchWorld();
    const expected: ChecksumReport[] = [];
    while (reference.tickCount < 60) {
      reference.tick();
      if (reference.tickCount % 20 === 0) expected.push({ tick: reference.tickCount, checksum: worldChecksum(reference) });
    }
    emptyTurns(match, 60);
    while (world.tickCount < 60) match.run(world, 1, LIMITS);
    expect(reports.map((report) => report.tick)).toEqual([20, 40, 60]);
    expect(reports).toEqual(expected);
  });

  it('refuses a turn gap and keeps its gate', () => {
    const { match } = setup();
    match.receive({ number: 0, commands: [] });
    expect(match.receive({ number: 2, commands: [] })).toEqual({ ok: false, expected: 1 });
    expect(match.gateTick).toBe(3);
  });

  it('catches up when far behind the gate, a bounded amount per frame', () => {
    const { match } = setup();
    const world = matchWorld();
    emptyTurns(match, 99);
    expect(match.gateTick).toBe(102);
    expect(match.run(world, 1, LIMITS)).toBe(1);
    expect(match.run(world, 1, LIMITS)).toBe(1 + 20);
    let frames = 2;
    while (match.gateTick - world.tickCount > LIMITS.slackTicks + 1 && frames < 100) {
      match.run(world, 1, LIMITS);
      frames++;
    }
    expect(frames).toBeLessThan(10);
  });

  it('runs the ticks the gate held back as soon as the next turn arrives, up to the owed cap', () => {
    const { match } = setup();
    const world = matchWorld();
    match.run(world, 2, LIMITS);
    expect(match.run(world, 2, LIMITS)).toBe(0);
    match.receive({ number: 0, commands: [] });
    match.receive({ number: 1, commands: [] });
    expect(match.run(world, 0, LIMITS)).toBe(2);
    expect(match.run(world, 9, LIMITS)).toBe(0);
    emptyTurns(match, 20);
    expect(match.run(world, 0, LIMITS)).toBe(LIMITS.owedTicks);
  });

  it('drains buffer it never needed until it waits at the gate for a moment before each turn', () => {
    const { match } = setup();
    const world = matchWorld();
    emptyTurns(match, 5);
    expect(match.gateTick - world.tickCount).toBe(8);
    for (let frame = 0; frame < 200; frame++) {
      match.run(world, 1, LIMITS);
      match.receive({ number: match.lastTurn + 1, commands: [] });
    }
    expect(match.gateTick - world.tickCount).toBeLessThanOrEqual(1);
  });

  it('says when the gate held the game, and runs nothing once stopped', () => {
    const { match } = setup();
    const world = matchWorld();
    match.run(world, 2, LIMITS);
    expect(match.heldAtGate).toBe(false);
    match.run(world, 10, LIMITS);
    expect(match.heldAtGate).toBe(true);
    emptyTurns(match, 20);
    match.stop();
    expect(match.stopped).toBe(true);
    expect(match.run(world, 10, LIMITS)).toBe(0);
    expect(world.tickCount).toBe(2);
  });

  it('remembers the last checksum it reported', () => {
    const { match, reports } = setup();
    const world = matchWorld();
    expect(match.lastChecksum).toBeNull();
    emptyTurns(match, 30);
    for (let frame = 0; frame < 5; frame++) match.run(world, 10, LIMITS);
    expect(match.lastChecksum).toEqual(reports[reports.length - 1]);
    expect(reports.length).toBeGreaterThan(0);
  });
  it('finish runs to the gate without reporting, then stops', () => {
    const { match, reports } = setup();
    const world = matchWorld();
    emptyTurns(match, 9);
    expect(match.finish(world)).toBe(match.gateTick);
    expect(world.tickCount).toBe(match.gateTick);
    expect(reports).toEqual([]);
    expect(match.stopped).toBe(true);
    emptyTurns(match, 20);
    expect(match.run(world, 5, LIMITS)).toBe(0);
    expect(match.finish(world)).toBe(0);
  });

  it('finish applies the commands due on the way', () => {
    const { match } = setup();
    const world = matchWorld();
    emptyTurns(match, 2);
    match.receive({ number: 3, commands: [{ slot: 0, command: KEEP_0 }] });
    match.finish(world);
    expect(match.inbox.log).toEqual([{ slot: 0, command: KEEP_0, tick: 5 }]);
  });

  it('counts the ticks the gate held back and the farthest it was behind', () => {
    const { match } = setup();
    const world = matchWorld();
    match.run(world, 10, LIMITS);
    expect(match.heldTicks).toBe(8);
    emptyTurns(match, 9);
    match.run(world, 1, LIMITS);
    expect(match.heldTicks).toBe(8);
    expect(match.maxBehind).toBe(match.gateTick - 2);
  });
});
