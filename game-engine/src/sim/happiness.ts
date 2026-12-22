import { POPULATION_CONFIG as config } from './population-config';

// 84,000 is divisible by all six intervals in ticks. Progress stays exact across tier changes.
const FULL = 84000;
const INTERVALS = [600, 400, 250, 150, 100, 70] as const;

export type HappinessView = Readonly<Pick<Happiness,
  'value' | 'remaining' | 'delay' | 'hungry' | 'deaths' | 'waiting' | 'unsafe' | 'interval'>>;

export class Happiness {
  public value = 100;
  public deaths = 0;
  public delay = 0;
  public hungry = false;
  public waiting = false;
  public unsafe = false;
  private elapsed = 0;
  private progress = FULL;

  /** Arrival interval at the current mood. */
  public get interval(): number {
    return INTERVALS[Math.floor(this.value / 20)];
  }

  /** Remaining ticks at today's rate. */
  public get remaining(): number {
    return Math.floor(((FULL - this.progress) * this.interval + FULL - 1) / FULL);
  }

  /** Bound a wave bonus or building loss. */
  public change(delta: number): void {
    this.value = Math.max(0, Math.min(100, this.value + delta));
  }

  /** A casualty starts mourning and cancels any banked instant arrival. */
  public mourn(count: number): void {
    if (!count) return;
    this.deaths += count;
    this.change(-5 * count);
    this.delay = config.recoveryDelay;
    this.elapsed = 0;
    if (this.progress === FULL) this.progress = 0;
  }

  /** Spend the single available arrival. */
  public arrived(): void {
    this.progress = 0;
  }

  /** Advance the realm clock once per simulation tick. */
  public tick(hungry = false): void {
    if (this.hungry !== hungry) this.elapsed = 0;
    this.hungry = hungry;
    if (this.delay > 0) this.delay--;
    else if (!hungry && ++this.elapsed >= config.recoveryTicks) {
      this.change(1);
      this.elapsed = 0;
    }
    if (hungry && ++this.elapsed >= config.hungerTicks) {
      this.change(-1);
      this.elapsed = 0;
    }
    this.progress = Math.min(FULL, this.progress + FULL / this.interval);
  }
}
