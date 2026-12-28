// One realm's research: the technologies it has finished, the one it is working on and those lined up after it.
import { type ArmySkills, NO_SKILLS } from './army-skills';
import type { ObjectKind } from './object-kind';
import { ResearchQueue } from './research-queue';
import { TECHNOLOGIES, Technology, technologyForBuilding, technologyUnlocking } from './technology';
import type { UnitKind } from './unit-kind';

/** What render, UI and the checksum may read of a realm's research. */
export interface ResearchView {
  /** Finished technologies, in the order they were finished. */
  readonly finished: readonly Technology[];
  /** The technology being researched; null for none. */
  readonly current: Technology | null;
  /** Ticks done on `current`; 0 without one. */
  readonly progress: number;
  /** The technologies that start by themselves after `current`, the next one first. Not paid for yet. */
  readonly queue: readonly Technology[];
  /** True while an upgraded keep stands; without one nothing can be started and `current` waits. */
  readonly open: boolean;
  /** Whether soldiers of `kind` may be trained. */
  canTrain(kind: UnitKind): boolean;
  /** Whether buildings of `kind` may be built. */
  canBuild(kind: ObjectKind): boolean;
  /** Whether an upgraded keep may be rebuilt in the gothic style. */
  readonly gothicKeep: boolean;
}

/** Why a technology cannot be started, queued or taken out of the queue, whatever the stores hold. */
export type ResearchFailure = 'NeedsUpgradedKeep' | 'AlreadyResearched' | 'ResearchBusy' | 'NeedsTechnology' | 'AlreadyQueued' | 'NotQueued' | 'QueueFull';

export class Research implements ResearchView {
  public readonly finished: Technology[] = [];
  public current: Technology | null = null;
  public progress = 0;
  private readonly lined = new ResearchQueue();
  /** Levels researched so far; a kind without an entry is at level 0. */
  private readonly buildingLevels = new Map<ObjectKind, number>();
  private readonly unitLevels = new Map<UnitKind, number>();
  /** What the whole army has learned; replaced, never changed, so soldiers may share it. */
  public skills: ArmySkills = NO_SKILLS;

  /** Research that goes on while `hasUpgradedKeep()` is true. One per realm. */
  public constructor(private readonly hasUpgradedKeep: () => boolean) {}

  /** See `ResearchView.open`. */
  public get open(): boolean {
    return this.hasUpgradedKeep();
  }

  /** See `ResearchView.queue`. */
  public get queue(): readonly Technology[] {
    return this.lined.entries;
  }

  /** Why `technology` cannot be started now; null when it can (its cost is not looked at). */
  public failure(technology: Technology): ResearchFailure | null {
    if (this.finished.includes(technology)) return 'AlreadyResearched';
    if (!this.open) return 'NeedsUpgradedKeep';
    const { needs } = TECHNOLOGIES[technology];
    if (needs !== null && !this.finished.includes(needs)) return 'NeedsTechnology';
    return this.current === null ? null : 'ResearchBusy';
  }

  /** Why `technology` cannot join the queue now; null when it can. What it needs may be under way or queued itself. */
  public queueFailure(technology: Technology): ResearchFailure | null {
    if (this.finished.includes(technology)) return 'AlreadyResearched';
    if (this.current === technology || this.queue.includes(technology)) return 'AlreadyQueued';
    if (!this.open) return 'NeedsUpgradedKeep';
    const { needs } = TECHNOLOGIES[technology];
    if (needs !== null && needs !== this.current && !this.finished.includes(needs) && !this.queue.includes(needs)) return 'NeedsTechnology';
    return this.lined.full ? 'QueueFull' : null;
  }

  /** Puts `technology` at the end of the queue, unpaid. Call only when `queueFailure` is null. */
  public enqueue(technology: Technology): void {
    this.lined.add(technology);
  }

  /** Takes `technology` and every queued one that needs it out of the queue; false when it is not queued. */
  public cancel(technology: Technology): boolean {
    if (!this.queue.includes(technology)) return false;
    this.lined.cancel(technology);
    return true;
  }

  /** The queued technology to start now, once it is paid for; null while one is under way, research waits or none is queued. */
  public get next(): Technology | null {
    return this.current === null && this.open ? this.queue[0] ?? null : null;
  }

  /** Starts `technology`, already paid for, also when it was queued. Call only when `failure` is null. */
  public start(technology: Technology): void {
    this.lined.take(technology);
    this.current = technology;
    this.progress = 0;
  }

  /** One tick of research; returns the technology it finished, or null. */
  public tick(): Technology | null {
    if (this.current === null || !this.open) return null;
    if (++this.progress < TECHNOLOGIES[this.current].ticks) return null;
    const done = this.current;
    this.complete(done);
    return done;
  }

  /** Finishes `technology` now, whatever it needs, and drops it when it was under way. Call once per technology. */
  public complete(technology: Technology): void {
    this.finished.push(technology);
    this.lined.take(technology);
    if (this.current === technology) {
      this.current = null;
      this.progress = 0;
    }
    const { effect } = TECHNOLOGIES[technology];
    if (effect.type === 'building') for (const kind of effect.kinds) this.buildingLevels.set(kind, effect.level);
    if (effect.type === 'unit') this.unitLevels.set(effect.kind, effect.level);
    if (effect.type === 'army') this.skills = Object.freeze({ ...this.skills, [effect.skill]: effect.level });
  }

  /** The level buildings of `kind` have. */
  public buildingLevel(kind: ObjectKind): number {
    return this.buildingLevels.get(kind) ?? 0;
  }

  /** The level soldiers of `kind` have. */
  public unitLevel(kind: UnitKind): number {
    return this.unitLevels.get(kind) ?? 0;
  }

  /** See `ResearchView.gothicKeep`. */
  public get gothicKeep(): boolean {
    return this.finished.includes(Technology.GothicKeep);
  }

  /** See `ResearchView.canTrain`. */
  public canTrain(kind: UnitKind): boolean {
    const needed = technologyUnlocking(kind);
    return needed === null || this.finished.includes(needed);
  }

  /** See `ResearchView.canBuild`. */
  public canBuild(kind: ObjectKind): boolean {
    const needed = technologyForBuilding(kind);
    return needed === null || this.finished.includes(needed);
  }
}
