import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { ComputerPlayer } from '../src/ai/computer-player';
import { ComputerSeats } from '../src/game/computer-seats';
import { GAME_CONFIG } from '../src/game/game-config';
import { WorldAssembler } from '../src/game/world-assembler';
import { WorldGenJob } from '../src/game/world-gen-job';
import type { LoggedCommand } from '../src/multiplayer/command-inbox';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import { aiWorld, runWithComputers } from './ai-world';

/** Runs `world` for `ticks` ticks with `seats` thinking before each, through `inbox`. */
function runSeats(world: World, seats: ComputerSeats, inbox: LocalInbox, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    seats.beforeTick(world, inbox);
    world.tick();
  }
}

/** The generated 512 map of `seed` as a computer game played from slot 0. */
function generatedWorld(seed: number): World {
  const result = new WorldGenJob().run({ seed, width: 512, height: 512 }, () => {});
  return new WorldAssembler().assemble(result, GAME_CONFIG.openingTicks, 'computer', 0, 'medium').world;
}

describe('a match against the computer', () => {
  it('plays the same way twice from the same world and level', () => {
    const checksums = [0, 1].map(() => {
      const world = aiWorld();
      runSeats(world, new ComputerSeats(world, 'medium', false), new LocalInbox(), 6000);
      expect([...world.objects()].filter((o) => o.owner === 1).length).toBeGreaterThan(3); // more than its opening
      return worldChecksum(world);
    });
    expect(checksums[1]).toBe(checksums[0]);
  }, 60_000);

  it('starts afresh on a new map: a new world is played exactly as by a computer that never played before', () => {
    // On the first map no Quarry fits anywhere, so the computer gives the step up and remembers that; the next map
    // has quarry ground, where a computer still holding that memory would play differently.
    const first = aiWorld({ quarryGround: false });
    runSeats(first, new ComputerSeats(first, 'medium', false), new LocalInbox(), 3000);
    const playedLog = (world: World, seats: ComputerSeats): readonly LoggedCommand[] => {
      const inbox = new LocalInbox();
      runSeats(world, seats, inbox, 3000);
      return inbox.log;
    };
    const second = aiWorld(); // "New map": Game makes new seats for the new world
    const afterNewMap = playedLog(second, new ComputerSeats(second, 'medium', false));
    const untouched = aiWorld();
    const neverPlayed = playedLog(untouched, new ComputerSeats(untouched, 'medium', false));
    expect(neverPlayed.length).toBeGreaterThan(0);
    expect(afterNewMap).toEqual(neverPlayed);
  }, 60_000);

  describe.runIf(process.env.AI_MATCHES)('headless matches (AI_MATCHES)', () => {
    it('Medium beats Easy on at least 2 of the seeds 1, 4 and 9', () => {
      let mediumWins = 0;
      let ended = 0;
      for (const seed of [1, 4, 9]) {
        const world = generatedWorld(seed);
        const players = [
          new ComputerPlayer(0, AI_CONFIG.levels.easy, seed),
          new ComputerPlayer(1, AI_CONFIG.levels.medium, seed),
        ];
        const inbox = new LocalInbox();
        let ticks = 0;
        for (; ticks < 36_000 && world.outcome.phase !== 'ended'; ticks++) runWithComputers(world, inbox, players, 1);
        const outcome = world.outcome;
        const winner = outcome.phase === 'ended' ? [0, 1].filter((slot) => !outcome.out.includes(slot)) : [];
        const army = [0, 1].map((slot) => world.soldiersOf(slot).count);
        console.log(
          `seed ${seed}: ${outcome.phase} after ${ticks} ticks, out ${JSON.stringify(outcome.out)}, ` +
            `winner ${JSON.stringify(winner)}, soldiers ${JSON.stringify(army)}`,
        );
        if (outcome.phase === 'ended') ended++;
        if (winner.length === 1 && winner[0] === 1) mediumWins++;
      }
      expect(ended).toBe(3);
      expect(mediumWins).toBeGreaterThanOrEqual(2);
    }, 1_800_000);

    it('thinks at Medium in under 8 ms on average on a generated map after 6000 ticks', () => {
      const world = generatedWorld(1);
      const players = [
        new ComputerPlayer(0, AI_CONFIG.levels.easy, 1),
        new ComputerPlayer(1, AI_CONFIG.levels.medium, 1),
      ];
      const inbox = new LocalInbox();
      runWithComputers(world, inbox, players, 6000);
      expect(world.outcome.phase).toBe('playing'); // still playing: its thinks do real work
      expect(world.outcome.out).toEqual([]);
      const medium = players[1];
      const every = AI_CONFIG.levels.medium.thinkTicks;
      let spent = 0;
      let most = 0;
      for (let think = 0; think < 50; think++) {
        while (world.tickCount % every !== 1 % every) world.tick();
        const start = performance.now();
        medium.beforeTick(world, inbox);
        const took = performance.now() - start;
        spent += took;
        most = Math.max(most, took);
        world.tick();
      }
      console.log(`Medium think: ${(spent / 50).toFixed(2)} ms on average, ${most.toFixed(2)} ms at most`);
      expect(spent / 50).toBeLessThan(8);
    }, 300_000);
  });
});
