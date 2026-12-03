// Keeps the game going in a hidden tab: browsers stop animation frames there, so while the page is hidden a worker's
// timer calls back every `GAME_CONFIG.backgroundTickMs` instead (a main-thread timer when workers are unavailable).
import type { BackgroundClockRequest } from './backgroundClock.worker';
import { GAME_CONFIG } from './GameConfig';

export class BackgroundClock {
  private worker: Worker | null = null;
  private fallbackTimer: ReturnType<typeof setInterval> | null = null;

  /** `onBeat` runs on every beat while the page is hidden. */
  public constructor(private readonly onBeat: () => void) {}

  /** Starts following the page's visibility. Call once, when the frame loop starts. */
  public start(): void {
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.onVisibilityChange();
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
        this.worker = new Worker(new URL('./backgroundClock.worker.ts', import.meta.url), { type: 'module' });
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
