// Player-facing text for raids, soldiers and training. No DOM.
import type { TextPick } from '../i18n/messages';
import type { SoldierSummary } from '../sim/army';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { waveEvent, type RaidView } from '../sim/raid-schedule';
import { RESOURCE_KINDS, ResourceKind } from '../sim/resource-kind';
import { type UnitKind, UNIT_KINDS } from '../sim/unit-kind';

/** Food first: it is what soldiers are about; then the rest in resource order (a Knight's sword and armour). */
export const COST_ORDER: readonly ResourceKind[] = [ResourceKind.Food, ...RESOURCE_KINDS.filter((k) => k !== ResourceKind.Food)];

/** The HUD's raid line: its text, and whether a raid is on (the line then stands out). */
export interface RaidLine {
  readonly text: TextPick;
  readonly active: boolean;
}

/** `Raid! 3 raiders` while raiders live, else `Raiders in 2:31` until the next wave; null while no Keep stands. */
export function raidLineText(raids: RaidView): RaidLine | null {
  const alive = raids.raidersAlive;
  if (alive > 0 && (raids.ticksToNextWave ?? Infinity) > 30 * TICKS_PER_SECOND) return { text: (m) => m.hud.raidNow(alive), active: true };
  if (raids.ticksToNextWave === null) return null;
  const seconds = Math.ceil(raids.ticksToNextWave / TICKS_PER_SECOND);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  if (seconds <= 30) {
    const n = raids.wave + 1;
    return { text: (m) => m.hud.incoming(n, clock, waveEvent(n)), active: true };
  }
  return { text: (m) => m.hud.raidNext(clock), active: false };
}

/** `3/100`: living soldiers over the shared limit; the resource bar's soldier slot. */
export function soldierCountText(soldiers: SoldierSummary): string {
  return `${soldiers.count}/${soldiers.room}`;
}

/** `Spearman · 10 food, 5 wood`: a training button's label, food first. */
export function trainButtonText(kind: UnitKind): TextPick {
  const { cost } = UNIT_KINDS[kind];
  return (m) => {
    const parts = COST_ORDER.filter((k) => cost[k] > 0).map((k) => `${cost[k]} ${m.build.amounts[k]}`);
    return m.panel.trainButton(m.names.units[kind], parts.join(', '));
  };
}
