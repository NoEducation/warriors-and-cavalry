// The determinism self-test: one scripted match from a fixed seed, played the same way in every browser and in Node.
// Every machine must reach the same checksum, or two players on them would go out of sync. Open `?selftest` in a dev
// build, or call `window.__debug.selfTest()`; `tests/determinism-self-test.test.ts` pins the number for Node.
import type { ChecksumReport } from '../multiplayer/lockstep-match';
import { LocalInbox } from '../multiplayer/local-inbox';
import type { World } from '../sim/world';
import { worldChecksum } from '../sim/world-checksum';
import { GAME_CONFIG } from './game-config';
import { playScript } from './self-test-script';
import { WorldAssembler } from './world-assembler';
import { WorldGenJob } from './world-gen-job';

/** The self-test's match: the map, how long it plays and how often it takes a checksum. */
export const SELF_TEST = Object.freeze({ seed: 4711, size: 512, ticks: 3000, reportEvery: 300 });

/** The final checksum Node computes; every browser must print the same. Update only for a deliberate rule change. */
export const SELF_TEST_EXPECTED = 4279203506;

/** What one run gives: a checksum every `reportEvery` ticks, the last one, and how long it took. */
export interface SelfTestResult {
  readonly checksums: readonly ChecksumReport[];
  readonly final: number;
  readonly millis: number;
}

/** A played self-test: the world at its end, its checksums, and the most soldiers each slot had at once. */
export interface PlayedSelfTest {
  readonly world: World;
  readonly checksums: readonly ChecksumReport[];
  readonly mostSoldiers: readonly number[];
}

/** Makes the self-test's map seen from slot 0 and plays the script for both slots. Takes seconds. */
export function playSelfTest(): PlayedSelfTest {
  const generated = new WorldGenJob().run({ seed: SELF_TEST.seed, width: SELF_TEST.size, height: SELF_TEST.size }, () => {});
  const world = new WorldAssembler().assemble(generated, GAME_CONFIG.openingTicks, 'online', 0).world;
  const inbox = new LocalInbox();
  const checksums: ChecksumReport[] = [];
  const mostSoldiers = [0, 0];
  while (world.tickCount < SELF_TEST.ticks) {
    for (const slot of [0, 1]) playScript(world, inbox, slot);
    world.tick();
    for (const slot of [0, 1]) mostSoldiers[slot] = Math.max(mostSoldiers[slot], world.soldiersOf(slot).count);
    if (world.tickCount % SELF_TEST.reportEvery === 0) checksums.push({ tick: world.tickCount, checksum: worldChecksum(world) });
  }
  return { world, checksums, mostSoldiers };
}

/** Runs the self-test, timed with `now` (milliseconds). */
export function runSelfTest(now: () => number): SelfTestResult {
  const started = now();
  const { checksums } = playSelfTest();
  return { checksums, final: checksums[checksums.length - 1].checksum, millis: now() - started };
}
