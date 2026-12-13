// The computer player's memory of lost buildings: per kind, the most it ever had and when its count fell below that.
import type { ObjectKind } from '../sim/object-kind';
import type { RealmSnapshot } from './realm-snapshot';

/** What is remembered of one kind. */
interface KindMemory {
  /** The most ever seen standing at once. */
  most: number;
  /** The tick the count last fell below `most`, or null while it stands at `most`. */
  fellAt: number | null;
}

/** Remembers the buildings lost per kind, so a level can wait before it rebuilds them. */
export class LossMemory {
  /** Per kind, keyed in the order first seen; only looked up, never iterated for a decision. */
  private readonly kinds = new Map<ObjectKind, KindMemory>();

  /** Notes the counts of `snapshot`: a new most, a fall below the most, or a count back at the most. Once per think. */
  public look(snapshot: RealmSnapshot): void {
    for (const [kind, count] of snapshot.counts) {
      if (!this.kinds.has(kind)) this.kinds.set(kind, { most: count, fellAt: null });
    }
    for (const [kind, memory] of this.kinds) {
      const count = snapshot.counts.get(kind) ?? 0;
      if (count >= memory.most) {
        memory.most = count;
        memory.fellAt = null;
      } else if (memory.fellAt === null) {
        memory.fellAt = snapshot.tick;
      }
    }
  }

  /** True while fewer of `kind` stand than the most ever and fewer than `delay` ticks have passed since the fall. */
  public held(kind: ObjectKind, tick: number, delay: number): boolean {
    const fellAt = this.kinds.get(kind)?.fellAt ?? null;
    return fellAt !== null && tick - fellAt < delay;
  }
}
