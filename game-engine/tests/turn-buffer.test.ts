import { describe, expect, it } from 'vitest';
import { TurnBuffer } from '../src/multiplayer/turn-buffer';
import { ObjectKind } from '../src/sim/object-kind';
import type { PlayerCommand } from '../src/sim/world-command';

const SETTINGS = { ticksPerTurn: 2, inputDelayTurns: 2, checksumEveryTurns: 10 };
const KEEP: PlayerCommand = { slot: 0, command: { type: 'placeBuilding', kind: ObjectKind.Keep, tx: 1, ty: 1 } };
const ORDER: PlayerCommand = { slot: 1, command: { type: 'orderMove', unitIds: [5], tx: 3, ty: 4 } };

describe('TurnBuffer', () => {
  it('lets ticks run up to D × T before any turn arrives', () => {
    const buffer = new TurnBuffer(SETTINGS);
    expect(buffer.gateTick).toBe(4);
    expect(buffer.lastTurn).toBe(-1);
  });

  it('moves the gate one turn per received turn', () => {
    const buffer = new TurnBuffer(SETTINGS);
    expect(buffer.receive({ number: 0, commands: [] })).toEqual({ ok: true });
    expect(buffer.gateTick).toBe(6);
    buffer.receive({ number: 1, commands: [] });
    buffer.receive({ number: 2, commands: [] });
    expect(buffer.gateTick).toBe(10);
    expect(buffer.lastTurn).toBe(2);
  });

  it('gives turn k its commands, in list order, at tick (k + D) × T', () => {
    const buffer = new TurnBuffer(SETTINGS);
    buffer.receive({ number: 0, commands: [] });
    buffer.receive({ number: 1, commands: [ORDER, KEEP] });
    expect(buffer.take(4)).toEqual([]);
    expect(buffer.take(5)).toEqual([]);
    expect(buffer.take(6)).toEqual([ORDER, KEEP]);
  });

  it('forgets a turn once its commands are taken', () => {
    const buffer = new TurnBuffer(SETTINGS);
    buffer.receive({ number: 0, commands: [KEEP] });
    expect(buffer.take(4)).toEqual([KEEP]);
    expect(buffer.take(4)).toEqual([]);
  });

  it('gives nothing for ticks before the first due tick', () => {
    const buffer = new TurnBuffer(SETTINGS);
    buffer.receive({ number: 0, commands: [KEEP] });
    for (let tick = 0; tick < 4; tick++) expect(buffer.take(tick)).toEqual([]);
  });

  it('throws when asked for a due turn it has not received (a tick past the gate)', () => {
    const buffer = new TurnBuffer(SETTINGS);
    expect(() => buffer.take(4)).toThrow(RangeError);
  });

  it('refuses a repeated, skipped or negative turn and changes nothing', () => {
    const buffer = new TurnBuffer(SETTINGS);
    expect(buffer.receive({ number: 1, commands: [] })).toEqual({ ok: false, expected: 0 });
    expect(buffer.receive({ number: -1, commands: [] })).toEqual({ ok: false, expected: 0 });
    buffer.receive({ number: 0, commands: [] });
    expect(buffer.receive({ number: 0, commands: [KEEP] })).toEqual({ ok: false, expected: 1 });
    expect(buffer.receive({ number: 2, commands: [] })).toEqual({ ok: false, expected: 1 });
    expect(buffer.gateTick).toBe(6);
    expect(buffer.take(4)).toEqual([]);
  });

  it('clear starts again from turn 0', () => {
    const buffer = new TurnBuffer(SETTINGS);
    buffer.receive({ number: 0, commands: [KEEP] });
    buffer.clear();
    expect(buffer.lastTurn).toBe(-1);
    expect(buffer.gateTick).toBe(4);
    expect(buffer.receive({ number: 0, commands: [] })).toEqual({ ok: true });
  });

  it('follows other settings', () => {
    const buffer = new TurnBuffer({ ticksPerTurn: 3, inputDelayTurns: 1, checksumEveryTurns: 5 });
    expect(buffer.gateTick).toBe(3);
    buffer.receive({ number: 0, commands: [KEEP] });
    expect(buffer.gateTick).toBe(6);
    expect(buffer.take(3)).toEqual([KEEP]);
  });
});
