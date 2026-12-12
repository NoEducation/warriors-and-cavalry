import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { ComputerPlayer } from '../src/ai/computer-player';
import { ComputerSeats } from '../src/game/computer-seats';
import { GAME_CONFIG } from '../src/game/game-config';
import { WorldAssembler } from '../src/game/world-assembler';
import { WorldGenJob } from '../src/game/world-gen-job';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import type { WorldCommand } from '../src/sim/world-command';
import { aiWorld, runWithComputers } from './ai-world';

/** Runs `world` for `ticks` ticks with `seats` thinking before each, through `inbox`. */
function runSeats(world: World, seats: ComputerSeats, inbox: LocalInbox, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    seats.beforeTick(world, inbox);
    world.tick();
  }
}

/** True when every object and unit id `command` names is in `world`. */
function namesOnlyIdsOf(world: World, command: WorldCommand): boolean {
  const unitIds = 'unitIds' in command ? [...command.unitIds] : [];
  const objects: number[] = [];
  if (command.type === 'demolish') objects.push(command.objectId);
  if (command.type === 'trainUnit') objects.push(command.barracksId);
  if (command.type === 'orderAttack' && command.targetObjectId !== undefined) objects.push(command.targetObjectId);
  if (command.type === 'orderAttack' && command.targetUnitId !== undefined) unitIds.push(command.targetUnitId);
  return unitIds.every((id) => world.unitById(id) !== undefined) && objects.every((id) => world.objectById(id) !== undefined);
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
      return worldChecksum(world);
    });
    expect(checksums[1]).toBe(checksums[0]);
  }, 60_000);

  it('starts afresh on a new map: the first think names only ids of the new world', () => {
    const first = aiWorld();
    runSeats(first, new ComputerSeats(first, 'medium', false), new LocalInbox(), 6000);
    expect(first.soldiersOf(1).count).toBeGreaterThan(0); // it had an army to remember
    const second = aiWorld();
    const inbox = new LocalInbox();
    const seats = new ComputerSeats(second, 'medium', false);
    for (let i = 0; i < 2000 && inbox.log.length === 0; i++) {
      seats.beforeTick(second, inbox);
      second.tick();
    }
    expect(inbox.log.length).toBeGreaterThan(0);
    for (const { command } of inbox.log) expect(namesOnlyIdsOf(second, command)).toBe(true);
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
  });

  it('thinks at Medium in under 8 ms on average on a generated map after 6000 ticks', () => {
    const world = generatedWorld(1);
    const players = [new ComputerPlayer(0, AI_CONFIG.levels.easy, 1), new ComputerPlayer(1, AI_CONFIG.levels.medium, 1)];
    const inbox = new LocalInbox();
    runWithComputers(world, inbox, players, 6000);
    expect(world.outcome.phase).toBe('playing'); // still playing: its thinks do real work
    expect(world.outcome.out).toEqual([]);
    const medium = players[1];
    const every = AI_CONFIG.levels.medium.thinkTicks;
    let spent = 0;
    for (let think = 0; think < 50; think++) {
      while (world.tickCount % every !== 1 % every) world.tick();
      const start = performance.now();
      medium.beforeTick(world, inbox);
      spent += performance.now() - start;
      world.tick();
    }
    console.log(`Medium think: ${(spent / 50).toFixed(2)} ms on average over 50 thinks`);
    expect(spent / 50).toBeLessThan(8);
  }, 300_000);
});
