// Waiting for the browser to paint, so a loader shows before a long, blocking step.
import * as Effect from 'effect/Effect';

/**
 * Longest wait for an animation frame: a hidden tab gets none, and an online match must not wait for the player to
 * look at the tab again before making its world (there is nothing to paint then anyway).
 */
const MAX_FRAME_WAIT_MS = 100;

/**
 * Ends after the browser has had a chance to paint (next animation frame, then a task), or after
 * `MAX_FRAME_WAIT_MS` when no frame comes (a hidden tab); after a task in Node.
 */
export const nextPaint: Effect.Effect<void> = Effect.callback<void>((resume) => {
  let frame: number | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let fallback: ReturnType<typeof setTimeout> | null = null;
  let finished = false;
  const done = (): void => {
    if (finished) return;
    finished = true;
    if (fallback !== null) clearTimeout(fallback);
    if (frame !== null) cancelAnimationFrame(frame);
    resume(Effect.void);
  };
  if (typeof requestAnimationFrame === 'undefined') timer = setTimeout(done, 0);
  else {
    frame = requestAnimationFrame(() => {
      frame = null;
      timer = setTimeout(done, 0);
    });
    fallback = setTimeout(done, MAX_FRAME_WAIT_MS);
  }
  return Effect.sync(() => {
    if (frame !== null) cancelAnimationFrame(frame);
    if (timer !== null) clearTimeout(timer);
    if (fallback !== null) clearTimeout(fallback);
  });
});
