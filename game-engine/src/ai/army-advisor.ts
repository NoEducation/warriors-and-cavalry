// The army advisor: the Barracks the computer wants, the soldiers it trains there, and sending them at intruders.
import { COMBAT_CONFIG } from '../sim/combat-config';
import type { EconomyView } from '../sim/economy';
import { type HomeArea, tileInArea } from '../sim/home-area';
import type { MapObject } from '../sim/map-object';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { RESOURCE_KINDS, ResourceKind } from '../sim/resource-kind';
import { UnitKind, UNIT_KINDS } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import type { LevelProfile } from './ai-config';
import type { BuildRequest } from './builder';
import type { RealmSnapshot } from './realm-snapshot';
import { woodReserve } from './wood-reserve';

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
   * `trainUnit` commands: while soldiers + queued < min(wantedArmy, room) and the economy affords one, the kind that
   * keeps Spearmen : Archers closest to `profile.mix` (Spearman on a tie), at the Barracks with the shortest queue
   * (lowest id on a tie), queues below `COMBAT_CONFIG.queueLimit`; at most one per Barracks per think; never below
   * the wood kept for a hut (`woodReserve`, wood-costing soldiers only). Reads the
   * training queues of the slot's own Barracks only. Call once per think, after the builder spent its share.
   */
  public train(
    world: World,
    snapshot: RealmSnapshot,
    economy: EconomyView,
    profile: LevelProfile,
  ): readonly WorldCommand[] {
    const queues: BarracksQueue[] = [];
    let spearmen = 0;
    let archers = 0;
    for (const soldier of snapshot.soldiers) {
      if (soldier.kind === UnitKind.Spearman) spearmen++;
      else archers++;
    }
    for (const building of snapshot.buildings) {
      if (building.kind !== ObjectKind.Barracks) continue;
      const entries = world.trainingQueue(building.id)?.entries ?? [];
      for (const { kind } of entries) {
        if (kind === UnitKind.Spearman) spearmen++;
        else archers++;
      }
      queues.push({ barracks: building, length: entries.length });
    }
    const cap = Math.min(profile.wantedArmy, world.soldiersOf(snapshot.slot).room);
    const spent = RESOURCE_KINDS.map(() => 0);
    const wood = ResourceKind.Wood;
    const hutReserve = woodReserve(snapshot, profile);
    const expanding = queues.length === 1 && profile.barracks > 1 && (!this.lostBarracks || profile.rebuildsBarracks);
    const commands: WorldCommand[] = [];
    while (spearmen + archers < cap) {
      const at = this.shortestQueue(queues);
      if (at === null) break;
      const kind = this.nextKind(spearmen, archers, profile.mix);
      const cost = UNIT_KINDS[kind].cost;
      // Once a fighting force is ready, keep enough wood to expand parallel training.
      const reserve = expanding && spearmen + archers >= profile.attackMinSoldiers
        ? Math.max(hutReserve, OBJECT_KINDS[ObjectKind.Barracks].cost[wood]) : hutReserve;
      if (!RESOURCE_KINDS.every((r) => economy.amount(r) - spent[r]! >= cost[r] + (r === wood ? reserve : 0))) break;
      for (const r of RESOURCE_KINDS) spent[r]! += cost[r];
      if (kind === UnitKind.Spearman) spearmen++;
      else archers++;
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

  /** The kind whose addition leaves spearmen : archers closest to `mix` (cross-multiplied), Spearman on a tie. */
  private nextKind(spearmen: number, archers: number, mix: LevelProfile['mix']): UnitKind {
    const [ms, ma] = mix;
    const withSpearman = Math.abs((spearmen + 1) * ma - archers * ms);
    const withArcher = Math.abs(spearmen * ma - (archers + 1) * ms);
    return withArcher < withSpearman ? UnitKind.Archer : UnitKind.Spearman;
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
