// Event listeners whose lifetime is a scope: added now, removed when the scope closes.
import * as Effect from 'effect/Effect';
import type * as Scope from 'effect/Scope';

/** Adds `handler` for `type` events on `target` until the surrounding scope closes. */
export function listen(target: EventTarget, type: string, handler: EventListener): Effect.Effect<void, never, Scope.Scope> {
  return Effect.acquireRelease(
    Effect.sync(() => target.addEventListener(type, handler)),
    () => Effect.sync(() => target.removeEventListener(type, handler)),
  );
}
