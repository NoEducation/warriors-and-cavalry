import { describe, expect, it } from 'vitest';
import { ComputerSeats } from '../src/game/computer-seats';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { aiWorld } from './ai-world';
import { warWorld } from './match-world';

describe('ComputerSeats', () => {
  it('plays exactly the seats it is given', () => {
    expect(new ComputerSeats(warWorld(), [{ slot: 1, level: 'medium' }]).players.map((player) => player.slot)).toEqual([1]);
    expect(new ComputerSeats(warWorld(), []).players).toEqual([]);
  });

  it("thinks on the Easy level's cadence of 30 ticks", () => {
    const world = aiWorld();
    const seats = new ComputerSeats(world, [{ slot: 1, level: 'easy' }]);
    const inbox = new LocalInbox(); // logs the tick of every submit
    for (let i = 0; i < 600; i++) {
      seats.beforeTick(world, inbox);
      world.tick();
    }
    expect(inbox.log.length).toBeGreaterThan(0);
    for (const { tick } of inbox.log) expect(tick % 30).toBe(1);
  });
});
