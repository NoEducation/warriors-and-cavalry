// The `?selftest` page of dev builds: runs the determinism self-test behind the loader and shows its checksum, so it
// can be read on any machine and browser without opening the console.
import * as Duration from 'effect/Duration';
import * as Effect from 'effect/Effect';
import type { LoadingOverlay } from '../ui/loading-overlay';
import { runSelfTest, SELF_TEST, SELF_TEST_EXPECTED } from './determinism-self-test';

/** True when the page was opened as the self-test (`?selftest`). */
export function isSelfTestPage(search: string): boolean {
  return new URLSearchParams(search).has('selftest');
}

/** What the page says about a run that ended with `final` after `millis` milliseconds. */
export function selfTestText(final: number, millis: number): string {
  const verdict = final === SELF_TEST_EXPECTED ? 'matches Node' : `differs from Node (expected ${SELF_TEST_EXPECTED})`;
  return `Checksum ${final} — ${verdict}. ${Math.round(millis)} ms.`;
}

/** Runs the self-test behind `overlay` and shows the result there; a failure to run is shown as an error. */
export function selfTestPage(overlay: LoadingOverlay): Effect.Effect<void> {
  return Effect.gen(function* () {
    overlay.show(() => 'Self-test');
    overlay.setStage(() => `Playing map ${SELF_TEST.seed} for ${SELF_TEST.ticks} ticks`);
    // Let the loader paint before the main thread is busy for seconds.
    yield* Effect.sleep(Duration.millis(100));
    const result = yield* Effect.try(() => runSelfTest(() => performance.now()));
    console.info('Self-test checksums:', result.checksums);
    const done = selfTestText(result.final, result.millis);
    overlay.showDone(() => done);
  }).pipe(Effect.catch((error) => Effect.sync(() => overlay.showError(() => `The self-test failed: ${String(error)}`))));
}
