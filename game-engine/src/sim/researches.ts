// Research over all realms: the `research` command, and applying each finished technology to the world.
import type { Army } from './army';
import type { ObjectLifecycle } from './object-lifecycle';
import type { Owner } from './owner';
import type { Realms } from './realms';
import { TECHNOLOGIES, type Technology } from './technology';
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

  /** One tick of every realm's research in slot order; a finished technology improves what stands at once. */
  public tick(): void {
    for (const { slot, research } of this.realms.all()) {
      const done = research.tick();
      if (done === null) continue;
      const { effect } = TECHNOLOGIES[done];
      if (effect.type === 'building') this.lifecycle.improve(effect.kinds, effect.level, slot);
      else if (effect.type === 'unit') this.army.improve(effect.kind, effect.level, slot);
      else if (effect.type === 'army') this.army.teach(research.skills, slot);
    }
  }
}
