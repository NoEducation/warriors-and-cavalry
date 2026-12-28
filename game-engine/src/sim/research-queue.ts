// The technologies a realm has lined up: each is paid for and started by itself when the one before it is finished.
import { TECHNOLOGIES, type Technology } from './technology';

/** The most technologies a realm may have waiting, besides the one under way. */
export const RESEARCH_QUEUE_LIMIT = 5;

export class ResearchQueue {
  private readonly waiting: Technology[] = [];

  /** The waiting technologies, the next one first; none stands before the one it needs. */
  public get entries(): readonly Technology[] {
    return this.waiting;
  }

  /** True when no more can be added. */
  public get full(): boolean {
    return this.waiting.length >= RESEARCH_QUEUE_LIMIT;
  }

  /** Puts `technology` at the end. Call only when `Research.queueFailure` is null. */
  public add(technology: Technology): void {
    this.waiting.push(technology);
  }

  /** Takes `technology` out because it starts or is finished; those that need it stay. Harmless when it is not waiting. */
  public take(technology: Technology): void {
    const index = this.waiting.indexOf(technology);
    if (index >= 0) this.waiting.splice(index, 1);
  }

  /** Takes `technology` out unresearched, with every waiting one that needs it, directly or through others. */
  public cancel(technology: Technology): void {
    const dropped = new Set<Technology>([technology]);
    // A need always stands earlier in the queue, so one pass finds the whole chain.
    const kept = this.waiting.filter((id) => {
      const { needs } = TECHNOLOGIES[id];
      if (id !== technology && (needs === null || !dropped.has(needs))) return true;
      dropped.add(id);
      return false;
    });
    this.waiting.splice(0, this.waiting.length, ...kept);
  }
}
