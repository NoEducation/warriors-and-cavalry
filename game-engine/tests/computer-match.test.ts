import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { ComputerPlayer } from '../src/ai/computer-player';
import { ComputerSeats } from '../src/game/computer-seats';
import { GAME_CONFIG } from '../src/game/game-config';
import { WorldAssembler } from '../src/game/world-assembler';
import { WorldGenJob } from '../src/game/world-gen-job';
import type { LoggedCommand } from '../src/multiplayer/command-inbox';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import type { Level } from '../src/sim/level';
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

/** How one headless match on a generated map ended. */
interface MatchResult {
  readonly ended: boolean;
  readonly winner: readonly number[];
}

/** Plays `seed`'s generated map with `levels[slot]` in each slot for up to 36000 ticks; logs and returns the end. */
function playMatch(seed: number, levels: readonly [Level, Level]): MatchResult {
  const world = generatedWorld(seed);
  const players = levels.map((level, slot) => new ComputerPlayer(slot, AI_CONFIG.levels[level], seed));
  const inbox = new LocalInbox();
  let ticks = 0;
  for (; ticks < 36_000 && world.outcome.phase !== 'ended'; ticks++) runWithComputers(world, inbox, players, 1);
  const outcome = world.outcome;
  const winner = outcome.phase === 'ended' ? [0, 1].filter((slot) => !outcome.out.includes(slot)) : [];
  const army = [0, 1].map((slot) => world.soldiersOf(slot).count);
  console.log(
    `${levels[0]} v ${levels[1]}, seed ${seed}: ${outcome.phase} after ${ticks} ticks, ` +
      `out ${JSON.stringify(outcome.out)}, winner ${JSON.stringify(winner)}, soldiers ${JSON.stringify(army)}`,
  );
  return { ended: outcome.phase === 'ended', winner };
}

describe('a match against the computer', () => {
  it('plays the same way twice from the same world and level', () => {
    const checksums = [0, 1].map(() => {
      const world = aiWorld();
      runSeats(world, new ComputerSeats(world, [{ slot: 1, level: 'medium' }]), new LocalInbox(), 6000);
      expect([...world.objects()].filter((o) => o.owner === 1).length).toBeGreaterThan(3); // more than its opening
      return worldChecksum(world);
    });
    expect(checksums[1]).toBe(checksums[0]);
  }, 60_000);

  it('starts afresh on a new map: a new world is played exactly as by a computer that never played before', () => {
    // On the first map no Quarry fits anywhere, so the computer gives the step up and remembers that; the next map
    // has quarry ground, where a computer still holding that memory would play differently.
    const first = aiWorld({ quarryGround: false });
    runSeats(first, new ComputerSeats(first, [{ slot: 1, level: 'medium' }]), new LocalInbox(), 3000);
    const playedLog = (world: World, seats: ComputerSeats): readonly LoggedCommand[] => {
      const inbox = new LocalInbox();
      runSeats(world, seats, inbox, 3000);
      return inbox.log;
    };
    const second = aiWorld(); // "New map": Game makes new seats for the new world
    const afterNewMap = playedLog(second, new ComputerSeats(second, [{ slot: 1, level: 'medium' }]));
    const untouched = aiWorld();
    const neverPlayed = playedLog(untouched, new ComputerSeats(untouched, [{ slot: 1, level: 'medium' }]));
    expect(neverPlayed.length).toBeGreaterThan(0);
    expect(afterNewMap).toEqual(neverPlayed);
  }, 60_000);

  describe.runIf(process.env.AI_MATCHES)('headless matches (AI_MATCHES)', () => {
    it('Medium beats Easy on at least 2 of the seeds 1, 4 and 9', () => {
      const results = [1, 4, 9].map((seed) => playMatch(seed, ['easy', 'medium']));
      expect(results.filter((r) => r.ended).length).toBe(3);
      expect(results.filter((r) => r.winner.length === 1 && r.winner[0] === 1).length).toBeGreaterThanOrEqual(2);
    }, 1_800_000);

    it('Hard beats Easy on each of the seeds 1, 4 and 9 within 36000 ticks', () => {
      const results = [1, 4, 9].map((seed) => playMatch(seed, ['easy', 'hard']));
      expect(results.map((r) => r.winner)).toEqual([[1], [1], [1]]);
    }, 1_800_000);

    it('logs Hard against Medium on the seeds 1, 4 and 9', () => {
      const results = [1, 4, 9].map((seed) => playMatch(seed, ['medium', 'hard']));
      expect(results).toHaveLength(3); // logged only: the outcome is not asserted
    }, 1_800_000);

    for (const level of ['medium', 'hard'] as const) {
      it(`thinks at ${level} in under 8 ms on average on a generated map after 6000 ticks`, () => {
        const world = generatedWorld(1);
        const players = [
          new ComputerPlayer(0, AI_CONFIG.levels.easy, 1),
          new ComputerPlayer(1, AI_CONFIG.levels[level], 1),
        ];
        const inbox = new LocalInbox();
        runWithComputers(world, inbox, players, 6000);
        expect(world.outcome.phase).toBe('playing'); // still playing: its thinks do real work
        expect(world.outcome.out).toEqual([]);
        const thinker = players[1];
        const every = AI_CONFIG.levels[level].thinkTicks;
        let spent = 0;
        let most = 0;
        for (let think = 0; think < 50; think++) {
          while (world.tickCount % every !== 1 % every) world.tick();
          const start = performance.now();
          thinker.beforeTick(world, inbox);
          const took = performance.now() - start;
          spent += took;
          most = Math.max(most, took);
          world.tick();
        }
        console.log(`${level} think: ${(spent / 50).toFixed(2)} ms on average, ${most.toFixed(2)} ms at most`);
        expect(spent / 50).toBeLessThan(8);
      }, 300_000);
    }
  });
});
