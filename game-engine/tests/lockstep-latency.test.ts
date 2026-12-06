// Input lag of an online match with the server on the same machine: a LockstepMatch driven at 60 frames per second by
// the real SimulationRunner, against a stand-in server whose beat closes a turn every turn length, 1 ms away.
import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../src/game/game-config';
import { SimulationRunner } from '../src/game/simulation-runner';
import { LockstepMatch } from '../src/multiplayer/lockstep-match';
import { LOCKSTEP_DEFAULTS } from '../src/multiplayer/lockstep-settings';
import type { Turn } from '../src/multiplayer/turn-buffer';
import type { WorldCommand } from '../src/sim/world-command';
import { matchWorld } from './match-world';

const COMMAND: WorldCommand = { type: 'demolish', objectId: 999_999 };
const FRAME_MS = 16;
const ONE_WAY_MS = 1;

interface Timing {
  /** Where the server's beat falls within a turn, in ms. */
  readonly beatPhase: number;
  /** How long before the server's clock starts the client starts ticking, in ms. */
  readonly clientLead: number;
}

/** Milliseconds from each click to its command taking effect, clicking about once a second after the first 3 s. */
function clickToEffect({ beatPhase, clientLead }: Timing): number[] {
  const turnMs = LOCKSTEP_DEFAULTS.ticksPerTurn * 100;
  const world = matchWorld();
  const toServer: number[] = [];
  const toClient: { at: number; turn: Turn }[] = [];
  let arrived = 0;
  let nextTurn = 0;
  let now = -clientLead;
  const match = new LockstepMatch(LOCKSTEP_DEFAULTS, { sendCommand: () => toServer.push(now + ONE_WAY_MS), reportChecksum: () => {} });
  const runner = new SimulationRunner(10);
  const clicks: number[] = [];
  const delays: number[] = [];
  for (; now < 30_000; now++) {
    arrived += toServer.filter((at) => at === now).length;
    if (now >= 0 && (now - beatPhase) % turnMs === 0) {
      for (const due = Math.floor(now / turnMs) + 1; nextTurn < due; arrived = 0) {
        const commands = Array.from({ length: arrived }, () => ({ slot: 0, command: COMMAND }));
        toClient.push({ at: now + ONE_WAY_MS, turn: { number: nextTurn++, commands } });
      }
    }
    for (const delivery of toClient.filter((delivery) => delivery.at === now)) match.receive(delivery.turn);
    if ((now + clientLead) % FRAME_MS !== 0) continue;
    if (now > 3000 && now % 997 < FRAME_MS && clicks.length === delays.length) {
      clicks.push(now);
      match.inbox.submit(world, 0, COMMAND);
    }
    match.run(world, runner.ticksFor(FRAME_MS / 1000), GAME_CONFIG.lockstepPacing);
    if (match.inbox.log.length > delays.length) delays.push(now - clicks[delays.length]);
  }
  return delays;
}

describe('online input lag with a local server', () => {
  const timings: Timing[] = [
    { beatPhase: 0, clientLead: 0 },
    { beatPhase: 50, clientLead: 0 },
    { beatPhase: 90, clientLead: 0 },
    { beatPhase: 0, clientLead: 3000 },
    { beatPhase: 60, clientLead: 3000 },
  ];

  it.each(timings)('a click takes effect within about a turn (beat %o)', (timing) => {
    const delays = clickToEffect(timing);
    expect(delays.length).toBeGreaterThan(20);
    const average = delays.reduce((sum, delay) => sum + delay, 0) / delays.length;
    expect(average).toBeLessThan(80);
    expect(Math.max(...delays)).toBeLessThanOrEqual(130);
  });
});
