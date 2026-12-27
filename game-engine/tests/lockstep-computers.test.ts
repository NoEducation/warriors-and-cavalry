// Computers in an online match are played by every client itself, and a player who leaves is taken out by a command in a
// turn: two worlds of one match must stay identical through both.
import { describe, expect, it } from 'vitest';
import { ComputerSeats } from '../src/game/computer-seats';
import { matchSeats } from '../src/multiplayer/match-seats';
import { WorldAssembler } from '../src/game/world-assembler';
import { WorldGenJob } from '../src/game/world-gen-job';
import { ObjectKind } from '../src/sim/object-kind';
import type { World } from '../src/sim/world';
import { type Brain, openingNear, play, Server, Side } from './lockstep-harness';

const PLAYERS = [{ slot: 0, displayName: 'Ann', team: 1 }, { slot: 3, displayName: 'Bob', team: 2 }];
const COMPUTERS = [{ slot: 1, level: 'hard', team: 1 }, { slot: 2, level: 'easy', team: 3 }] as const;

/** A player who only raises their castle. */
function openingBrain(): Brain {
  let opened = false;
  return (world, send) => {
    if (opened) return;
    opened = true;
    openingNear(world, world.homeAreas.find((area) => area.slot === world.homeSlot)!).forEach(send);
  };
}

/** Ann's and Bob's machines in a match with two computers on seed 7. */
function sides(server: Server): void {
  const gen = new WorldGenJob().run({ seed: 7, width: 512, height: 512 }, () => {});
  for (const slot of [0, 3]) {
    const seats = matchSeats({ players: PLAYERS, computers: COMPUTERS });
    const { world, computers } = new WorldAssembler().assemble(structuredClone(gen), 1800, 'online', slot, undefined, seats);
    const side = new Side(world, server, openingBrain());
    side.match.playComputers(new ComputerSeats(world, computers));
    server.sides.push(side);
  }
}

const buildings = (world: World, slot: number): number => [...world.objects()].filter((o) => o.owner === slot).length;

describe('an online match with computers', () => {
  it('plays them the same in every world, and goes on the same after a player leaves', () => {
    const server = new Server();
    sides(server);
    const [ann, bob] = server.sides;
    play(server, 1600);
    for (const slot of [1, 2]) expect(buildings(ann.world, slot), `buildings of computer ${slot}`).toBeGreaterThan(2);
    // Nothing of the computers went over the wire.
    expect(server.closed.flatMap((turn) => turn.commands).every(({ slot }) => slot === 0 || slot === 3)).toBe(true);

    server.arrive({ slot: 3, command: { type: 'resign' } });
    play(server, 2000);
    for (const { world } of [ann, bob]) {
      expect(world.outcome).toMatchObject({ phase: 'playing', out: [3] });
      expect([...world.objects()].some((o) => o.kind === ObjectKind.Keep && o.owner === 3)).toBe(false);
    }
    for (let tick = 20; tick <= 2000; tick += 20) expect(bob.reports.get(tick), `checksums at tick ${tick}`).toBe(ann.reports.get(tick));
    expect(ann.reports.size).toBeGreaterThanOrEqual(100);
  }, 120_000);
});
