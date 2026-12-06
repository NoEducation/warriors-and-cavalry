// How an online match feels with the server on the same machine (or a jittery one): a LockstepMatch driven through
// advanceLockstep at 60 frames per second, as the frame loop drives it, against a stand-in server whose beat closes a
// turn every turn length. Measures click-to-effect time and how smoothly the drawn game time moves.
import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../src/game/game-config';
import { advanceLockstep, lockstepDrawFraction } from '../src/game/lockstep-frame';
import { SimulationRunner } from '../src/game/simulation-runner';
import { LockstepMatch } from '../src/multiplayer/lockstep-match';
import { LOCKSTEP_DEFAULTS } from '../src/multiplayer/lockstep-settings';
import type { Turn } from '../src/multiplayer/turn-buffer';
import type { WorldCommand } from '../src/sim/world-command';
import { matchWorld } from './match-world';

const COMMAND: WorldCommand = { type: 'demolish', objectId: 999_999 };
const FRAME_MS = 16;
/** Readings start once the client has settled. */
const SETTLED_MS = 5000;

interface Timing {
  /** Where the server's beat falls within a turn, in ms. */
  readonly beatPhase: number;
  /** How long before the server's clock starts the client starts ticking, in ms. */
  readonly clientLead: number;
  /** Most extra delay of a turn on its way to the client, in ms (uniform, seeded). */
  readonly jitter: number;
}

interface Feel {
  /** Milliseconds from each click to its command taking effect. */
  readonly delays: number[];
  /** How far the drawn game time moved each frame, in ticks. */
  readonly steps: number[];
}

/** Plays 30 s, clicking about once a second after the first 3 s. */
function play({ beatPhase, clientLead, jitter }: Timing): Feel {
  const turnMs = LOCKSTEP_DEFAULTS.ticksPerTurn * 100;
  const world = matchWorld();
  const toServer: number[] = [];
  const toClient: { at: number; turn: Turn }[] = [];
  let seed = 12345;
  const random = (): number => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32;
  let arrived = 0;
  let nextTurn = 0;
  let lastArrival = 0;
  let now = -clientLead;
  const match = new LockstepMatch(LOCKSTEP_DEFAULTS, { sendCommand: () => toServer.push(now + 1), reportChecksum: () => {} });
  const runner = new SimulationRunner(10);
  runner.lockToRealTime();
  const frame = { match, runner, world, pacing: GAME_CONFIG.lockstepPacing, ticksPerSecond: 10 };
  const clicks: number[] = [];
  const delays: number[] = [];
  const steps: number[] = [];
  let drawn: number | null = null;
  for (; now < 30_000; now++) {
    arrived += toServer.filter((at) => at === now).length;
    if (now >= 0 && (now - beatPhase) % turnMs === 0) {
      for (const due = Math.floor(now / turnMs) + 1; nextTurn < due; arrived = 0) {
        const commands = Array.from({ length: arrived }, () => ({ slot: 0, command: COMMAND }));
        // One connection: a turn never overtakes the one before it.
        lastArrival = Math.max(lastArrival, now + 1 + Math.floor(random() * jitter));
        toClient.push({ at: lastArrival, turn: { number: nextTurn++, commands } });
      }
    }
    for (const delivery of toClient.filter((delivery) => delivery.at === now)) match.receive(delivery.turn);
    if ((now + clientLead) % FRAME_MS !== 0) continue;
    if (now > 3000 && now % 997 < FRAME_MS && clicks.length === delays.length) {
      clicks.push(now);
      match.inbox.submit(world, 0, COMMAND);
    }
    advanceLockstep(frame, FRAME_MS / 1000, GAME_CONFIG.maxTicksPerFrame);
    if (match.inbox.log.length > delays.length) delays.push(now - clicks[delays.length]);
    const time = world.tickCount + lockstepDrawFraction(match, runner);
    if (drawn !== null && now > SETTLED_MS) steps.push(time - drawn);
    drawn = time;
  }
  return { delays, steps };
}

const average = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

describe('online match feel with a local server', () => {
  const timings: Timing[] = [
    { beatPhase: 0, clientLead: 0, jitter: 0 },
    { beatPhase: 50, clientLead: 0, jitter: 0 },
    { beatPhase: 90, clientLead: 0, jitter: 0 },
    { beatPhase: 0, clientLead: 3000, jitter: 0 },
    { beatPhase: 60, clientLead: 3000, jitter: 0 },
  ];

  it.each(timings)('a click takes effect within about a turn (%o)', (timing) => {
    const { delays } = play(timing);
    expect(delays.length).toBeGreaterThan(20);
    expect(average(delays)).toBeLessThan(90);
    expect(Math.max(...delays)).toBeLessThanOrEqual(150);
  });

  it.each(timings)('drawn game time moves forward smoothly, every frame (%o)', (timing) => {
    const { steps } = play(timing);
    const nominal = FRAME_MS / 100;
    expect(Math.min(...steps)).toBeGreaterThan(0);
    expect(Math.max(...steps)).toBeLessThan(nominal * GAME_CONFIG.lockstepPacing.maxRate + 0.01);
  });
});

describe('online match feel with turns up to 30 ms late', () => {
  const timing: Timing = { beatPhase: 40, clientLead: 0, jitter: 30 };

  it('keeps clicks prompt', () => {
    const { delays } = play(timing);
    expect(average(delays)).toBeLessThan(120);
  });

  it('almost never stops or jumps the drawn game time', () => {
    const { steps } = play(timing);
    const nominal = FRAME_MS / 100;
    const rough = steps.filter((step) => step <= 0 || step > nominal * 1.5);
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
    expect(rough.length / steps.length).toBeLessThan(0.01);
  });
});
