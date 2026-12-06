// The buffer a lockstep client never needed lately: the smallest distance left to the gate after a frame, over the
// last one to two windows of ticks. Plain TypeScript: it runs every frame.

export class SpareWindow {
  /** The window the current bucket covers (`tick / size`, floored); null before the first reading. */
  private bucket: number | null = null;
  private current = Infinity;
  /** The previous bucket's smallest reading; none (infinite) before a second bucket. */
  private previous = Infinity;

  /** A window of `size` ticks (at least 1). */
  public constructor(private readonly size: number) {}

  /** Notes that `leftover` ticks were left to the gate after a frame that ended at tick `tick`. Call after every frame. */
  public record(tick: number, leftover: number): void {
    const bucket = Math.floor(tick / Math.max(1, this.size));
    if (this.bucket === null) this.bucket = bucket;
    if (bucket > this.bucket) {
      this.previous = this.current;
      this.current = Infinity;
      this.bucket = bucket;
    }
    this.current = Math.min(this.current, leftover);
  }

  /** Ticks of buffer the turns never needed over the last window or two: never negative, 0 before any reading. */
  public get spare(): number {
    const smallest = Math.min(this.previous, this.current);
    return smallest === Infinity ? 0 : Math.max(0, smallest);
  }

  /** Lowers every reading by `ticks` run beyond real time: they used up that much of the buffer. */
  public drained(ticks: number): void {
    this.previous = Math.max(0, this.previous - ticks);
    this.current = Math.max(0, this.current - ticks);
  }
}
