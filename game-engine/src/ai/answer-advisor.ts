// The answer advisor: when a soldier the computer cannot raise yet would answer the enemy's army, it works toward it one
// step at a time: an iron mine, the smiths for knights, the keep's upgrade, then the technologies.
import type { EconomyView } from '../sim/economy';
import { KEEP_CONFIG } from '../sim/keep-config';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import type { ResearchView } from '../sim/research';
import { NO_RESOURCES, RESOURCE_KINDS, type ResourceAmounts, ResourceKind } from '../sim/resource-kind';
import { TECHNOLOGIES, type Technology, technologyUnlocking } from '../sim/technology';
import { UnitKind } from '../sim/unit-kind';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG, type LevelProfile } from './ai-config';
import { answerScore } from './army-answer';
import type { RealmSnapshot } from './realm-snapshot';

/** The building that gathers each resource a step may lack. */
const GATHERER = new Map<ResourceKind, ObjectKind>([
  [ResourceKind.Wood, ObjectKind.WoodcutterHut],
  [ResourceKind.Stone, ObjectKind.Quarry],
  [ResourceKind.Food, ObjectKind.WheatFarm],
  [ResourceKind.Iron, ObjectKind.IronMine],
]);

/** The next step toward the soldiers that answer the enemy. */
export interface AnswerPlan {
  /** The building it wants now, or null. */
  readonly build: ObjectKind | null;
  /** The keep's upgrade or the technology it starts now, when it can be paid. */
  readonly command: WorldCommand | null;
  /** What other spending should leave for the step; nothing when no saving would reach it. */
  readonly savings: ResourceAmounts;
}

/** Works toward the soldiers that answer the enemy; holds no state. */
export class AnswerAdvisor {
  /**
   * The step for this think, or null while a Barracks or `profile.attackMinSoldiers` soldiers are missing, or when the
   * soldiers it can raise already answer the enemy well enough. Buildings in `skipped` (no site anywhere) end the plan:
   * nothing here works without them. With `needsHousing` a home comes first, since a mine or smith without a worker is
   * of no use. Call once per think, after the opening.
   */
  public plan(
    snapshot: RealmSnapshot,
    research: ResearchView,
    economy: EconomyView,
    profile: LevelProfile,
    skipped: ReadonlySet<ObjectKind>,
    needsHousing = false,
  ): AnswerPlan | null {
    if (!snapshot.counts.has(ObjectKind.Barracks) || snapshot.soldiers.length < profile.attackMinSoldiers) return null;
    const smiths = this.wantsKnights(snapshot, profile);
    const aim = this.aim(snapshot, research, profile);
    if (!smiths && aim === null) return null;
    const build = needsHousing ? ObjectKind.Hovel : this.missing(snapshot, smiths);
    if (build !== null) {
      return skipped.has(build) ? null : { build, command: null, savings: this.savings(snapshot, economy, OBJECT_KINDS[build].cost) };
    }
    if (aim === null || snapshot.keep === null) return null;
    if (research.current !== null) return { build: null, command: null, savings: NO_RESOURCES };
    const technology = this.nextTechnology(aim, research);
    const cost = research.open ? TECHNOLOGIES[technology].cost : KEEP_CONFIG.cost;
    if (!RESOURCE_KINDS.every((kind) => economy.amount(kind) >= cost[kind])) {
      return { build: null, command: null, savings: this.savings(snapshot, economy, cost) };
    }
    const command: WorldCommand = research.open ? { type: 'research', technology } : { type: 'upgradeKeep', objectId: snapshot.keep.id };
    return { build: null, command, savings: cost };
  }

  /** True when Knights fare better against the enemy than both Spearmen and Archers, by `AI_CONFIG.knightLead`. */
  private wantsKnights(snapshot: RealmSnapshot, profile: LevelProfile): boolean {
    if (!profile.raises.includes(UnitKind.Knight)) return false;
    const score = (kind: UnitKind): number => answerScore(kind, snapshot.enemyUnits);
    return score(UnitKind.Knight) >= Math.max(score(UnitKind.Spearman), score(UnitKind.Archer)) + AI_CONFIG.knightLead;
  }

  /** The next building the plan lacks: a mine, then with `smiths` both smiths and a second mine to feed them. */
  private missing(snapshot: RealmSnapshot, smiths: boolean): ObjectKind | null {
    const { counts } = snapshot;
    if (!counts.has(ObjectKind.IronMine)) return ObjectKind.IronMine;
    if (!smiths) return null;
    for (const kind of [ObjectKind.Blacksmith, ObjectKind.Armourer]) if (!counts.has(kind)) return kind;
    return counts.get(ObjectKind.IronMine)! < 2 ? ObjectKind.IronMine : null;
  }

  /**
   * The soldier worth researching: the first of `profile.raises` that needs it and whose `answerScore` is above 0 and
   * near the best of those; null when none is, or when a soldier the realm can train already is half as good.
   */
  private aim(snapshot: RealmSnapshot, research: ResearchView, profile: LevelProfile): UnitKind | null {
    const scores = profile.raises.map((kind) => ({ kind, known: research.canTrain(kind), score: answerScore(kind, snapshot.enemyUnits) }));
    const unknown = scores.filter(({ known, score }) => !known && score > 0);
    const best = Math.max(0, ...unknown.map(({ score }) => score));
    if (scores.some(({ known, score }) => known && score * 2 >= best)) return null;
    return unknown.find(({ score }) => score * 3 >= best * 2)?.kind ?? null;
  }

  /** The first technology on the way to `kind` that is not finished. */
  private nextTechnology(kind: UnitKind, research: ResearchView): Technology {
    let next = technologyUnlocking(kind)!;
    for (let needs = TECHNOLOGIES[next].needs; needs !== null && !research.finished.includes(needs); needs = TECHNOLOGIES[next].needs) next = needs;
    return next;
  }

  /** `cost` when the iron for it is there and everything else it lacks is being gathered: only then others wait. */
  private savings(snapshot: RealmSnapshot, economy: EconomyView, cost: ResourceAmounts): ResourceAmounts {
    const reachable = RESOURCE_KINDS.every((kind) => {
      if (economy.amount(kind) >= cost[kind]) return true;
      const gatherer = GATHERER.get(kind);
      return kind !== ResourceKind.Iron && gatherer !== undefined && snapshot.counts.has(gatherer);
    });
    return reachable ? cost : NO_RESOURCES;
  }
}
