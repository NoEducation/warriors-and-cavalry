// The smallest margin a lockstep client kept before the gate lately, over the last one to two windows of ticks: how
// much of its buffer the turns never needed (negative while it waits at the gate). Plain TypeScript: it runs every frame.

export class SpareWindow {
  /** The window the current bucket covers (`tick / size`, floored); null before the first reading. */
  private bucket: number | null = null;
  private current = Infinity;
  /** The previous bucket's smallest reading; none (infinite) before a second bucket. */
  private previous = Infinity;

  /** A window of `size` ticks (at least 1). */
  public constructor(private readonly size: number) {}

  /** Notes a margin of `margin` ticks before the gate after a frame that ended at tick `tick`. Call after every frame. */
  public record(tick: number, margin: number): void {
    const bucket = Math.floor(tick / Math.max(1, this.size));
    if (this.bucket === null) this.bucket = bucket;
    if (bucket > this.bucket) {
      this.previous = this.current;
      this.current = Infinity;
      this.bucket = bucket;
    }
    this.current = Math.min(this.current, margin);
  }

  /** The smallest margin over the last window or two; null before any reading. */
  public get spare(): number | null {
    const smallest = Math.min(this.previous, this.current);
    return smallest === Infinity ? null : smallest;
  }

  /**
   * Lowers every reading by `ticks` the clock ran beyond real time (raises them when negative): the margins they
   * measured are that much smaller from now on, so the clock does not overshoot on stale readings.
   */
  public advanced(ticks: number): void {
    this.previous -= ticks;
    this.current -= ticks;
  }
}
