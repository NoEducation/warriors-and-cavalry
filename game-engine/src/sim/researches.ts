// Research over all realms: the research commands, starting what is queued, and applying each finished technology to the world.
import type { Army } from './army';
import type { ObjectLifecycle } from './object-lifecycle';
import type { Owner } from './owner';
import type { Realm } from './realm';
import type { Realms } from './realms';
import { TECHNOLOGIES, type Technology, TECHNOLOGY_LIST } from './technology';
import type { CommandFailure, ResearchSuccess } from './world-command';

export class Researches {
  /** Research of `realms`, improving buildings through `lifecycle` and soldiers through `army`. Create once per world. */
  public constructor(
    private readonly realms: Realms,
    private readonly lifecycle: ObjectLifecycle,
    private readonly army: Army,
  ) {}

  /** Pays for `technology` and starts it for `slot`. Call for a `research` command. */
  public start(technology: Technology, slot: Owner): ResearchSuccess | CommandFailure {
    const realm = this.realms.of(slot);
    if (!realm) return { ok: false, reason: 'UnknownCommand' };
    const reason = realm.research.failure(technology);
    if (reason) return { ok: false, reason };
    if (!realm.economy.spend(TECHNOLOGIES[technology].cost)) return { ok: false, reason: 'NotEnoughResources' };
    realm.research.start(technology);
    return { ok: true, technology };
  }

  /** Lines `technology` up for `slot`; it is paid for when it starts. Call for a `queueResearch` command. */
  public enqueue(technology: Technology, slot: Owner): ResearchSuccess | CommandFailure {
    const realm = this.realms.of(slot);
    if (!realm) return { ok: false, reason: 'UnknownCommand' };
    const reason = realm.research.queueFailure(technology);
    if (reason) return { ok: false, reason };
    realm.research.enqueue(technology);
    return { ok: true, technology };
  }

  /** Takes `technology`, and what needs it, out of `slot`'s queue. Call for an `unqueueResearch` command. */
  public cancel(technology: Technology, slot: Owner): ResearchSuccess | CommandFailure {
    const realm = this.realms.of(slot);
    if (!realm) return { ok: false, reason: 'UnknownCommand' };
    return realm.research.cancel(technology) ? { ok: true, technology } : { ok: false, reason: 'NotQueued' };
  }

  /**
   * One tick of every realm's research in slot order; a finished technology improves what stands at once, and the next
   * queued one starts in the same tick if the stores can pay for it. Otherwise it waits, and those behind it too.
   */
  public tick(): void {
    for (const realm of this.realms.all()) {
      const done = realm.research.tick();
      if (done !== null) this.improve(realm, done);
      const { next } = realm.research;
      if (next !== null && realm.economy.spend(TECHNOLOGIES[next].cost)) realm.research.start(next);
    }
  }

  /** Finishes every technology `slot` has not finished yet, at once and free. Admin mode only. */
  public finishAll(slot: Owner): void {
    const realm = this.realms.of(slot);
    if (!realm) return;
    // In list order, where each technology follows the one it needs, so levels only go up.
    for (const technology of TECHNOLOGY_LIST) {
      if (realm.research.finished.includes(technology)) continue;
      realm.research.complete(technology);
      this.improve(realm, technology);
    }
  }

  /** Improves what stands and who serves in `realm` by the just finished `technology`. */
  private improve({ slot, research }: Realm, technology: Technology): void {
    const { effect } = TECHNOLOGIES[technology];
    if (effect.type === 'building') this.lifecycle.improve(effect.kinds, effect.level, slot);
    else if (effect.type === 'unit') this.army.improve(effect.kind, effect.level, slot);
    else if (effect.type === 'army') this.army.teach(research.skills, slot);
  }
}
