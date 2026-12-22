import { POPULATION_CONFIG as config } from './population-config';

// 84,000 is divisible by every interval in ticks. Progress stays exact across tier changes.
const FULL = 84000;
const INTERVALS = [150, 150, 125, 75, 50, 35] as const;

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

  /**
   * Workers were killed: `first` at buildings that were safe until now, `repeats` at ones already known as dangerous.
   * A first death costs more, starts mourning and cancels any banked instant arrival; a repeat only costs a little.
   */
  public mourn(first: number, repeats = 0): void {
    this.deaths += first + repeats;
    this.change(-5 * first - repeats);
    if (!first) return;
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
