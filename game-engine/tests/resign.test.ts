import { describe, expect, it } from 'vitest';
import { matchWorld } from './match-world';
import { teamSetup, teamWorld } from './team-world';

describe('resign', () => {
  it('takes the slot out and clears its castle while the others play on', () => {
    const world = teamWorld([1, 2, 3]);
    expect(world.apply({ type: 'resign' }, 1)).toEqual({ ok: true });
    world.tick();
    expect(world.outcome).toMatchObject({ phase: 'playing', out: [1], beaten: [1] });
    expect([...world.objects()].some((object) => object.owner === 1)).toBe(false);
    expect(world.apply({ type: 'resign' }, 1)).toEqual({ ok: false, reason: 'GameOver' });
  });

  it('ends the match when one team is left', () => {
    const world = teamWorld([1, 1, 2]);
    world.apply({ type: 'resign' }, 2);
    expect(world.outcome).toMatchObject({ phase: 'ended', winners: [0, 1] });
  });

  it('works before the castle stands', () => {
    const world = matchWorld(teamSetup([1, 2, 3]));
    expect(world.apply({ type: 'resign' }, 2)).toEqual({ ok: true });
    expect(world.outcome.out).toEqual([2]);
  });

  it('is nothing outside a war', () => {
    expect(matchWorld().apply({ type: 'resign' }, 0)).toEqual({ ok: false, reason: 'UnknownCommand' });
  });
});
