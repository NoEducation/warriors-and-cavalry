import { describe, expect, it } from 'vitest';
import type { MatchSetup } from '../src/sim/match-setup';
import { matchSetup, matchWorld } from './match-world';

/** The two-slot test setup with `change` laid over it. */
const setupWith = (change: Partial<MatchSetup>): MatchSetup => ({ ...matchSetup(), ...change });

describe('a match setup is checked when the world is made', () => {
  it('builds the usual setups', () => {
    expect(() => matchWorld()).not.toThrow();
    expect(() => matchWorld(null)).not.toThrow();
    expect(() => matchWorld(setupWith({ players: [0] }))).not.toThrow();
    expect(() => matchWorld(setupWith({ homeSlot: 1 }))).not.toThrow();
  });

  it('refuses no players', () => {
    expect(() => matchWorld(setupWith({ players: [] }))).toThrow(RangeError);
  });

  it('refuses players out of ascending order or repeated', () => {
    expect(() => matchWorld(setupWith({ players: [1, 0] }))).toThrow(RangeError);
    expect(() => matchWorld(setupWith({ players: [0, 0] }))).toThrow(RangeError);
  });

  it('refuses a player that is not a player slot', () => {
    expect(() => matchWorld(setupWith({ players: [0, 1.5] }))).toThrow(RangeError);
    expect(() => matchWorld(setupWith({ players: [-1, 0] }))).toThrow(RangeError);
    expect(() => matchWorld(setupWith({ players: [0, 99] }))).toThrow(RangeError);
  });

  it('refuses a home slot that is not playing', () => {
    expect(() => matchWorld(setupWith({ players: [0], homeSlot: 1 }))).toThrow(RangeError);
  });

  it('refuses a player without a home area', () => {
    const homeAreas = matchSetup().homeAreas.filter((area) => area.slot === 0);
    expect(() => matchWorld(setupWith({ homeAreas }))).toThrow(RangeError);
  });
});
