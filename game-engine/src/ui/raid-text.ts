// Player-facing text for raids, soldiers and training. No DOM.
import type { TextPick } from '../i18n/messages';
import type { SoldierSummary } from '../sim/army';
import { TICKS_PER_SECOND } from '../sim/game-time';
import type { RaidView } from '../sim/raid-schedule';
import { ResourceKind } from '../sim/resource-kind';
import { type UnitKind, UNIT_KINDS } from '../sim/unit-kind';
import { EN } from '../i18n/messages';

/** Food first: it is what soldiers are about. */
const COST_ORDER: readonly ResourceKind[] = [ResourceKind.Food, ResourceKind.Wood, ResourceKind.Stone];

/** The HUD's raid line: its text, and whether a raid is on (the line then stands out). */
export interface RaidLine {
  readonly text: TextPick;
  readonly active: boolean;
}

/** `Raid! 3 raiders` while raiders live, else `Raiders in 2:31` until the next wave; null while no Keep stands. */
export function raidLineText(raids: RaidView): RaidLine | null {
  const alive = raids.raidersAlive;
  if (alive > 0) return { text: (m) => m.hud.raidNow(alive), active: true };
  if (raids.ticksToNextWave === null) return null;
  const seconds = Math.ceil(raids.ticksToNextWave / TICKS_PER_SECOND);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return { text: (m) => m.hud.raidNext(clock), active: false };
}

/** `3/8`: living soldiers over the room the Barracks give; the resource bar's soldier slot. */
export function soldierCountText(soldiers: SoldierSummary): string {
  return `${soldiers.count}/${soldiers.room}`;
}

/** `Spearman · 10 food, 5 wood`: a training button's label, food first. */
export function trainButtonText(kind: UnitKind): string {
  const { cost } = UNIT_KINDS[kind];
  const name = EN.names.units[kind];
  const parts = COST_ORDER.filter((k) => cost[k] > 0).map((k) => `${cost[k]} ${EN.names.resources[k]}`);
  return `${name} · ${parts.join(', ')}`;
}
