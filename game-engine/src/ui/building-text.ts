// Player-facing text for the building panel: health, what the building makes and who works there, housing, storage
// and soldier room. No DOM.
import type { SoldierSummary } from '../sim/army';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { OBJECT_KINDS, type ObjectKind } from '../sim/object-kind';
import type { PopulationSummary } from '../sim/population';
import type { ProductionState } from '../sim/production';
import { RESOURCE_KINDS } from '../sim/resource-kind';
import type { HitPoints } from '../sim/structures';
import { peasantCountText, productionStatusText } from './status-text';
import { EN } from '../i18n/messages';

/** What the building panel shows of one building. */
export interface BuildingInfoView {
  readonly kind: ObjectKind;
  readonly hitPoints: HitPoints | null;
  readonly production: ProductionState | null;
  readonly population: PopulationSummary;
  readonly soldiers: SoldierSummary;
  /** True for another slot's building: the panel shows only its health. */
  readonly enemy: boolean;
}

/** Why a building has no worker, as the player reads it. */
const NO_WORKER_HINT: Partial<Record<ProductionState['status'], string>> = Object.freeze({
  noWorker: 'Needs a peasant: build more housing',
  workerCannotReach: 'No peasant can reach it from the Keep',
});

/** The panel's lines for `view`, top to bottom; for an enemy building only its health. */
export function buildingInfoLines(view: BuildingInfoView): string[] {
  const info = OBJECT_KINDS[view.kind];
  const lines: string[] = [];
  if (view.hitPoints) lines.push(`Health ${view.hitPoints.current}/${view.hitPoints.max}`);
  if (view.enemy) return lines;
  if (info.production) {
    const { resource, yield: amount, cycleTicks } = info.production;
    lines.push(`Makes ${amount} ${EN.names.resources[resource]} every ${cycleTicks / TICKS_PER_SECOND} s`);
  }
  if (view.production) lines.push(...productionLines(view.production));
  if (info.housing > 0) lines.push(`Houses ${info.housing} · Peasants ${peasantCountText(view.population)}`);
  const stored = RESOURCE_KINDS.filter((k) => info.storage[k] > 0).map((k) => `${info.storage[k]} ${EN.names.resources[k]}`);
  if (stored.length > 0) lines.push(`Stores ${stored.join(', ')}`);
  if (info.soldierRoom > 0) lines.push(`Room for ${info.soldierRoom} soldiers`);
  return lines;
}

/** `Worker: working · 40%`, plus a hint while the building has no worker. */
function productionLines(state: ProductionState): string[] {
  const progress = state.status === 'working' ? ` · ${Math.floor((100 * state.progress) / state.cycleTicks)}%` : '';
  const lines = [`Worker: ${productionStatusText(state.status)(EN)}${progress}`];
  const hint = NO_WORKER_HINT[state.status];
  if (hint) lines.push(hint);
  return lines;
}
