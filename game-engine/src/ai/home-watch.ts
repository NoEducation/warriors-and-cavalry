// Watches the computer's home for the war planner: who intrudes, whether the Keep is under attack, how long to wait.
import { tileInArea } from '../sim/home-area';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import { centreOf } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';

/** What one think sees at home. */
export interface HomeAlarm {
  /** The enemy unit in the home area nearest the Keep (the area centre without one; lowest id on a tie), or null. */
  readonly intruder: UnitView | null;
  /** True when the Keep lost hit points since the last look, or the intruder is within `keepAlarmRadius` of it. */
  readonly threat: boolean;
  /** True when gathering should hold still: a threat, or an intruder for at most `gatherPauseThinks` thinks running. */
  readonly hold: boolean;
}

/** Remembers the Keep's last seen hit points and how many thinks in a row an intruder has been home. */
export class HomeWatch {
  private keepId: number | null = null;
  private keepHitPoints = 0;
  private intrudedThinks = 0;

  /** This think's look at the home of `snapshot`'s slot. Call exactly once per think. */
  public look(world: World, snapshot: RealmSnapshot): HomeAlarm {
    const losing = this.keepLosing(world, snapshot);
    const intruder = this.intruder(world, snapshot);
    this.intrudedThinks = intruder === null ? 0 : this.intrudedThinks + 1;
    const threat = intruder !== null && (losing || this.nearKeep(snapshot, intruder));
    const waiting = intruder !== null && this.intrudedThinks <= AI_CONFIG.gatherPauseThinks;
    return { intruder, threat, hold: threat || waiting };
  }

  /** True when the Keep stood at the last look with more hit points than now; notes the hit points for next time. */
  private keepLosing(world: World, snapshot: RealmSnapshot): boolean {
    const keep = snapshot.keep;
    const hitPoints = keep === null ? null : world.buildingHitPoints(keep.id);
    if (keep === null || hitPoints === null) {
      this.keepId = null;
      return false;
    }
    const losing = keep.id === this.keepId && hitPoints.current < this.keepHitPoints;
    this.keepId = keep.id;
    this.keepHitPoints = hitPoints.current;
    return losing;
  }

  /** True when `unit` is within `AI_CONFIG.keepAlarmRadius` tiles of the own Keep's centre. */
  private nearKeep(snapshot: RealmSnapshot, unit: UnitView): boolean {
    if (snapshot.keep === null) return false;
    const at = centreOf(snapshot.keep);
    return Math.max(Math.abs(unit.tx - at.tx), Math.abs(unit.ty - at.ty)) <= AI_CONFIG.keepAlarmRadius;
  }

  /** The enemy unit inside the own home area nearest the Keep (else the area centre), lowest id on a tie, or null. */
  private intruder(world: World, snapshot: RealmSnapshot): UnitView | null {
    const area = world.homeAreas.find((home) => home.slot === snapshot.slot);
    if (area === undefined) return null;
    const at = snapshot.keep === null ? { tx: area.cx, ty: area.cy } : centreOf(snapshot.keep);
    let best: UnitView | null = null;
    let bestDistance = 0;
    for (const enemy of snapshot.enemyUnits) {
      if (!tileInArea(area, enemy.tx, enemy.ty)) continue;
      const distance = (enemy.tx - at.tx) ** 2 + (enemy.ty - at.ty) ** 2;
      if (best === null || distance < bestDistance) [best, bestDistance] = [enemy, distance];
    }
    return best;
  }
}
