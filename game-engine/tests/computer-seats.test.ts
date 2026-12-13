import { describe, expect, it } from 'vitest';
import { ComputerSeats } from '../src/game/computer-seats';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { aiWorld } from './ai-world';
import { playingWorld, warWorld } from './match-world';

describe('ComputerSeats', () => {
  it('plays every slot but the home slot in a local war match', () => {
    const seats = new ComputerSeats(warWorld(), 'medium', false);
    expect(seats.players.map((player) => player.slot)).toEqual([1]);
  });

  it('plays no slot in a raids match', () => {
    expect(new ComputerSeats(playingWorld(), 'medium', false).players).toEqual([]);
  });

  it('plays no slot online', () => {
    expect(new ComputerSeats(warWorld(), 'medium', true).players).toEqual([]);
  });

  it("thinks on the Easy level's cadence of 30 ticks", () => {
    const world = aiWorld();
    const seats = new ComputerSeats(world, 'easy', false);
    const inbox = new LocalInbox(); // logs the tick of every submit
    for (let i = 0; i < 600; i++) {
      seats.beforeTick(world, inbox);
      world.tick();
    }
    expect(inbox.log.length).toBeGreaterThan(0);
    for (const { tick } of inbox.log) expect(tick % 30).toBe(1);
  });
});
