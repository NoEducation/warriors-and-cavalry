// Replaying a match log offline: the log one player downloads rebuilds both players' worlds and their checksums.
import { readFileSync } from 'node:fs';
import * as Schema from 'effect/Schema';
import { describe, expect, it } from 'vitest';
import { firstDifference, replayMatchLog } from '../src/game/match-replay';
import { WorldAssembler } from '../src/game/world-assembler';
import { WorldGenJob } from '../src/game/world-gen-job';
import { ComputerSeats } from '../src/game/computer-seats';
import { GAME_CONFIG } from '../src/game/game-config';
import { LOCKSTEP_DEFAULTS } from '../src/multiplayer/lockstep-settings';
import { type MatchLog, MatchLogSchema } from '../src/multiplayer/match-log';
import { matchSeats } from '../src/multiplayer/match-seats';
import { MatchRecorder } from '../src/multiplayer/match-recorder';
import { type Brain, openingNear, play, Server, Side } from './lockstep-harness';

const SEED = 7;
const SIZE = 512;

/** The match's people, and the computer every client plays itself. */
const PLAYERS = [{ slot: 0, displayName: 'A', team: 1 }, { slot: 1, displayName: 'B', team: 2 }];
const COMPUTERS = [{ slot: 2, level: 'hard', team: 2 }] as const;

/** A log of 600 ticks of a match on seed 7, both openings played, a computer in it, as side A (slot 0) recorded it. */
function recordedLog(): MatchLog {
  const gen = new WorldGenJob().run({ seed: SEED, width: SIZE, height: SIZE }, () => {});
  const assemble = (slot: number) => new WorldAssembler().assemble(structuredClone(gen), GAME_CONFIG.openingTicks, 'online', slot, undefined, matchSeats({ players: PLAYERS, computers: COMPUTERS }));
  const side = (slot: number): Side => {
    const { world, computers } = assemble(slot);
    const made = new Side(world, server, brain());
    made.match.playComputers(new ComputerSeats(world, computers));
    return made;
  };
  const brain = (): Brain => {
    let opened = false;
    return (world, send) => {
      if (opened) return;
      opened = true;
      openingNear(world, world.homeAreas[world.homeSlot]).forEach(send);
    };
  };
  const server = new Server();
  server.sides.push(side(0), side(1));
  play(server, 600);
  const recorder = new MatchRecorder({
    buildId: 'test',
    seed: SEED,
    mapSize: SIZE,
    slot: 0,
    settings: LOCKSTEP_DEFAULTS,
    players: PLAYERS,
    computers: COMPUTERS,
  });
  for (const turn of server.closed) recorder.turn(turn);
  for (const [tick, checksum] of server.sides[0].reports) recorder.checksum({ tick, checksum });
  return recorder.toLog();
}

describe('replayMatchLog', () => {
  it('replays a recorded log to the recorded checksums from both slots', () => {
    const log = Schema.decodeUnknownSync(MatchLogSchema)(JSON.parse(JSON.stringify(recordedLog())));
    expect(log.turns.length).toBeGreaterThan(0);
    expect(log.checksums.length).toBeGreaterThanOrEqual(29);
    expect(firstDifference(log.checksums, replayMatchLog(log, 0))).toBeNull();
    expect(firstDifference(log.checksums, replayMatchLog(log, 1))).toBeNull();
  }, 120_000);

  it('reports the first tick whose checksum differs', () => {
    const recorded = [
      { tick: 20, checksum: 1 },
      { tick: 40, checksum: 2 },
      { tick: 60, checksum: 3 },
    ];
    expect(firstDifference(recorded, new Map([[20, 1], [40, 9], [60, 9]]))).toBe(40);
    expect(firstDifference(recorded, new Map([[20, 1], [40, 2]]))).toBe(60);
    expect(firstDifference(recorded, new Map([[20, 1], [40, 2], [60, 3]]))).toBeNull();
  });

  it.skipIf(!process.env.MATCH_LOG)('replays the log in MATCH_LOG as both slots', () => {
    const log = Schema.decodeUnknownSync(MatchLogSchema)(JSON.parse(readFileSync(process.env.MATCH_LOG ?? '', 'utf8')));
    for (const slot of log.players.map((player) => player.slot)) {
      const tick = firstDifference(log.checksums, replayMatchLog(log, slot));
      console.info(`slot ${slot}: ${tick === null ? 'replays identically' : `first difference at tick ${tick}`}`);
    }
  }, 600_000);
});
