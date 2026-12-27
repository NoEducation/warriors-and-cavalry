import * as Schema from 'effect/Schema';
import { GAME_CONFIG } from '../src/game/game-config';
import { describe, expect, it } from 'vitest';
import { MatchLogSchema } from '../src/multiplayer/match-log';
import { LockstepMatch } from '../src/multiplayer/lockstep-match';
import { LOCKSTEP_DEFAULTS } from '../src/multiplayer/lockstep-settings';
import { MatchRecorder } from '../src/multiplayer/match-recorder';
import { ObjectKind } from '../src/sim/object-kind';
import type { PlayerCommand } from '../src/sim/world-command';
import { matchWorld } from './match-world';

const KEEP: PlayerCommand = { slot: 1, command: { type: 'placeBuilding', kind: ObjectKind.Keep, tx: 92, ty: 92 } };

function recorder(): MatchRecorder {
  return new MatchRecorder({
    buildId: 'abc1234',
    seed: 4711,
    mapSize: 512,
    slot: 0,
    settings: LOCKSTEP_DEFAULTS,
    players: [
      { slot: 0, displayName: 'A', team: 1 },
      { slot: 1, displayName: 'B', team: 2 },
    ],
    computers: [],
  });
}

describe('MatchRecorder', () => {
  it('records only non-empty turns and counts them all', () => {
    const log = recorder();
    log.turn({ number: 0, commands: [] });
    log.turn({ number: 1, commands: [KEEP] });
    log.turn({ number: 2, commands: [] });
    log.checksum({ tick: 20, checksum: 99 });
    log.ended('desynced');
    expect(log.toLog()).toMatchObject({
      matchLogVersion: 2,
      seed: 4711,
      turnCount: 3,
      turns: [{ number: 1, commands: [KEEP] }],
      checksums: [{ tick: 20, checksum: 99 }],
      end: 'desynced',
    });
  });

  it('round-trips through JSON and MatchLogSchema', () => {
    const log = recorder();
    log.turn({ number: 0, commands: [KEEP] });
    const decoded = Schema.decodeUnknownSync(MatchLogSchema)(JSON.parse(JSON.stringify(log.toLog())));
    expect(decoded).toEqual(log.toLog());
  });

  it('is fed turns and checksums by its LockstepMatch', () => {
    const log = recorder();
    const match = new LockstepMatch(LOCKSTEP_DEFAULTS, { sendCommand: () => {}, reportChecksum: () => {} }, log);
    const world = matchWorld();
    for (let n = 0; n <= 20; n++) match.receive({ number: n, commands: n === 1 ? [KEEP] : [] });
    match.run(world, 20, GAME_CONFIG.lockstepPacing);
    expect(log.toLog().turnCount).toBe(21);
    expect(log.toLog().turns.map((turn) => turn.number)).toEqual([1]);
    expect(log.toLog().checksums.map((report) => report.tick)).toEqual([20]);
  });
});
