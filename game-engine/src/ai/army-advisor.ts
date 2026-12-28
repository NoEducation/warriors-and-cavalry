// The army advisor: the Barracks the computer wants, the soldiers it trains there, and sending them at intruders.
import { COMBAT_CONFIG } from '../sim/combat-config';
import type { EconomyView } from '../sim/economy';
import { type HomeArea, tileInArea } from '../sim/home-area';
import type { MapObject } from '../sim/map-object';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { NO_RESOURCES, RESOURCE_KINDS, ResourceKind } from '../sim/resource-kind';
import { UnitKind, UNIT_KINDS } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG, type LevelProfile } from './ai-config';
import type { AnswerPlan } from './answer-advisor';
import { armyWeights, kindBehind } from './army-answer';
import type { BuildRequest } from './builder';
import type { RealmSnapshot } from './realm-snapshot';
import { woodReserve } from './wood-reserve';

/** What a soldier may need besides wood and food; a kind it is missing for is passed over, not waited for. */
const ARMS: readonly ResourceKind[] = [ResourceKind.Iron, ResourceKind.Swords, ResourceKind.Armour];

/** The soldiers every realm can raise from the start; only these leave places free for a better answer. */
const ORDINARY: readonly UnitKind[] = [UnitKind.Spearman, UnitKind.Archer];

/** One own Barracks and how many soldiers wait in its queue. */
interface BarracksQueue {
  readonly barracks: MapObject;
  length: number;
}

/** Decides the army's buildings, training and home defence; remembers only whether it ever lost a Barracks. */
export class ArmyAdvisor {
  /** The most Barracks seen standing at once. */
  private mostBarracks = 0;
  /** True once the Barracks count dropped below what it was (one was lost). */
  private lostBarracks = false;

  /**
   * Barracks wanted now: one when the slot owns fewer than `profile.barracks`, has ≥ 2 Woodcutter huts and ≥ 1 Wheat
   * farm and its opening is done (the brain asks only after the opening phase), and, with `rebuildsBarracks` false,
   * only while it has never lost one. Call once per think: it notices a lost Barracks by the count dropping.
   */
  public buildRequests(snapshot: RealmSnapshot, profile: LevelProfile): readonly BuildRequest[] {
    const count = snapshot.counts.get(ObjectKind.Barracks) ?? 0;
    if (count < this.mostBarracks) this.lostBarracks = true;
    this.mostBarracks = Math.max(this.mostBarracks, count);
    if (count >= profile.barracks) return [];
    if (!profile.rebuildsBarracks && this.lostBarracks) return [];
    if ((snapshot.counts.get(ObjectKind.WoodcutterHut) ?? 0) < 2) return [];
    if ((snapshot.counts.get(ObjectKind.WheatFarm) ?? 0) < 1) return [];
    return [{ kind: ObjectKind.Barracks, reason: 'army' }];
  }

  /**
   * `trainUnit` commands: while soldiers + queued < min(wantedArmy, room), the kind furthest behind its share of the
   * army that answers the enemy (`armyWeights` over the kinds of `profile.raises` this realm can train and has the iron
   * and arms for), at the Barracks with the shortest queue (lowest id on a tie), queues below
   * `COMBAT_CONFIG.queueLimit`; at most one per Barracks per think; none while that kind's wood or food is short. Never
   * below the wood kept for a hut (`woodReserve`) nor, once an attack group, the home guard and half the wanted army
   * stand, below what `plan` saves up; once the home guard stands, nor below `mineWood`, the wood for a mine of the
   * opening. The last `AI_CONFIG.answerRoom` places are not filled with Spearmen and Archers while `plan` is under way or
   * a kind it would raise next waits for its arms. Reads the training queues of the slot's own Barracks only. Call once per think,
   * after the builder spent its share.
   */
  public train(
    world: World,
    snapshot: RealmSnapshot,
    economy: EconomyView,
    profile: LevelProfile,
    plan: AnswerPlan | null = null,
    mineWood = 0,
  ): readonly WorldCommand[] {
    const queues: BarracksQueue[] = [];
    const counts = new Map<UnitKind, number>();
    let size = 0;
    const add = (kind: UnitKind): void => {
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
      size++;
    };
    for (const soldier of snapshot.soldiers) add(soldier.kind);
    for (const building of snapshot.buildings) {
      if (building.kind !== ObjectKind.Barracks) continue;
      const entries = world.trainingQueue(building.id)?.entries ?? [];
      for (const { kind } of entries) add(kind);
      queues.push({ barracks: building, length: entries.length });
    }
    const cap = Math.min(profile.wantedArmy, world.soldiersOf(snapshot.slot).room);
    const spent = RESOURCE_KINDS.map(() => 0);
    const wood = ResourceKind.Wood;
    const hutReserve = woodReserve(snapshot, profile);
    const expanding = plan === null && queues.length === 1 && profile.barracks > 1 && (!this.lostBarracks || profile.rebuildsBarracks);
    const research = world.researchOf(snapshot.slot);
    const trainable = profile.raises.filter((kind) => research?.canTrain(kind));
    const savings = plan?.savings ?? NO_RESOURCES;
    const force = Math.min(cap, profile.attackMinSoldiers + profile.homeGuard);
    const most = Math.max(force, cap - AI_CONFIG.answerRoom);
    const weights = armyWeights(trainable, snapshot.enemyUnits, profile.mix);
    const forging = snapshot.counts.has(ObjectKind.Blacksmith) && snapshot.counts.has(ObjectKind.Armourer);
    const left = (r: ResourceKind): number => economy.amount(r) - spent[r]!;
    const commands: WorldCommand[] = [];
    while (size < cap) {
      const at = this.shortestQueue(queues);
      if (at === null) break;
      const armed = new Map([...weights].filter(([kind]) => ARMS.every((r) => left(r) >= UNIT_KINDS[kind].cost[r])));
      const kind = kindBehind(armed, counts);
      const awaited = plan !== null || (forging && kind !== kindBehind(weights, counts));
      if (kind === null || (awaited && size >= most && ORDINARY.includes(kind))) break;
      const cost = UNIT_KINDS[kind].cost;
      const ready = size >= profile.attackMinSoldiers;
      // Once a fighting force is ready, keep enough wood for a second Barracks, or what the plan saves up for.
      const kept = (r: ResourceKind): number => {
        const saved = size * 2 >= cap && size >= force ? savings[r] : 0;
        if (r !== wood) return saved;
        return Math.max(hutReserve, saved, size >= profile.homeGuard ? mineWood : 0, expanding && ready ? OBJECT_KINDS[ObjectKind.Barracks].cost[wood] : 0);
      };
      if (!RESOURCE_KINDS.every((r) => left(r) >= cost[r] + (cost[r] > 0 ? kept(r) : 0))) break;
      for (const r of RESOURCE_KINDS) spent[r]! += cost[r];
      add(kind);
      at.length = COMBAT_CONFIG.queueLimit; // one per Barracks per think
      commands.push({ type: 'trainUnit', barracksId: at.barracks.id, unitKind: kind });
    }
    return commands;
  }

  /**
   * `orderAttack` commands sending idle home soldiers (not in `busy`: the war planner's attack group and the tower
   * watch's posted Archers, who shoot from height) at the enemy unit inside `area` nearest its centre (lowest id on a
   * tie); none when no enemy is inside or no soldier is idle.
   */
  public defend(snapshot: RealmSnapshot, area: HomeArea, busy: ReadonlySet<number>): readonly WorldCommand[] {
    let target: UnitView | null = null;
    let best = 0;
    for (const enemy of snapshot.enemyUnits) {
      if (!tileInArea(area, enemy.tx, enemy.ty)) continue;
      const dx = enemy.tx - area.cx;
      const dy = enemy.ty - area.cy;
      const distance = dx * dx + dy * dy;
      if (target === null || distance < best) {
        target = enemy;
        best = distance;
      }
    }
    if (target === null) return [];
    const unitIds = snapshot.soldiers.filter((s) => s.order === 'idle' && !busy.has(s.id)).map((s) => s.id);
    if (unitIds.length === 0) return [];
    return [{ type: 'orderAttack', unitIds, targetUnitId: target.id }];
  }

  /** The Barracks with the shortest queue below the limit (lowest id on a tie), or null. */
  private shortestQueue(queues: readonly BarracksQueue[]): BarracksQueue | null {
    let best: BarracksQueue | null = null;
    for (const queue of queues) {
      if (queue.length >= COMBAT_CONFIG.queueLimit) continue;
      if (best === null || queue.length < best.length) best = queue;
    }
    return best;
  }
}
