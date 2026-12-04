// Keeps the game going in a hidden tab: browsers stop animation frames there, so while the page is hidden a worker's
// timer calls back every `GAME_CONFIG.backgroundTickMs` instead (a main-thread timer when workers are unavailable).
import * as Effect from 'effect/Effect';
import type * as Scope from 'effect/Scope';
import type { BackgroundClockRequest } from './background-clock.worker';
import { GAME_CONFIG } from './game-config';
import { listen } from './listen';

export class BackgroundClock {
  private worker: Worker | null = null;
  private fallbackTimer: ReturnType<typeof setInterval> | null = null;

  /** `onBeat` runs on every beat while the page is hidden. */
  public constructor(private readonly onBeat: () => void) {}

  /**
   * Follows the page's visibility until the surrounding scope closes, which stops the beats and the clock worker.
   * Run once, when the frame loop starts.
   */
  public follow(): Effect.Effect<void, never, Scope.Scope> {
    const stop = Effect.sync(() => {
      this.halt();
      this.worker?.terminate();
      this.worker = null;
    });
    return Effect.andThen(Effect.addFinalizer(() => stop), listen(document, 'visibilitychange', this.onVisibilityChange)).pipe(
      Effect.andThen(Effect.sync(this.onVisibilityChange)),
    );
  }

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) this.beat();
    else this.halt();
  };

  private beat(): void {
    if (this.post({ type: 'start', intervalMs: GAME_CONFIG.backgroundTickMs })) return;
    this.fallbackTimer ??= setInterval(this.onBeat, GAME_CONFIG.backgroundTickMs);
  }

  private halt(): void {
    this.post({ type: 'stop' });
    if (this.fallbackTimer !== null) clearInterval(this.fallbackTimer);
    this.fallbackTimer = null;
  }

  /** Sends `request` to the clock worker, creating it on first use; false when no worker can run. */
  private post(request: BackgroundClockRequest): boolean {
    try {
      if (!this.worker) {
        if (request.type === 'stop') return false;
        this.worker = new Worker(new URL('./background-clock.worker.ts', import.meta.url), { type: 'module' });
        this.worker.onmessage = (): void => this.onBeat();
      }
      this.worker.postMessage(request);
      return true;
    } catch {
      this.worker = null;
      return false;
    }
  }
}
