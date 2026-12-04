// Waiting for the browser to paint, so a loader shows before a long, blocking step.
import * as Effect from 'effect/Effect';

/** Ends after the browser has had a chance to paint (next animation frame, then a task); after a task in Node. */
export const nextPaint: Effect.Effect<void> = Effect.callback<void>((resume) => {
  let frame: number | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const done = (): void => resume(Effect.void);
  if (typeof requestAnimationFrame === 'undefined') timer = setTimeout(done, 0);
  else
    frame = requestAnimationFrame(() => {
      frame = null;
      timer = setTimeout(done, 0);
    });
  return Effect.sync(() => {
    if (frame !== null) cancelAnimationFrame(frame);
    if (timer !== null) clearTimeout(timer);
  });
});
