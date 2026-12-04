// Why making a world can fail: the generation itself threw, or the worker that runs it is not there.
import * as Data from 'effect/Data';

/** Generating or assembling the world threw; `message` says why. */
export class WorldGenFailed extends Data.TaggedError('WorldGenFailed')<{ readonly message: string }> {}

/** No world-generation worker can run here (no `Worker` support), or it crashed; generate on the main thread. */
export class WorldGenWorkerUnavailable extends Data.TaggedError('WorldGenWorkerUnavailable')<{ readonly message: string }> {}

/** The text of whatever a failed step threw. */
export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
