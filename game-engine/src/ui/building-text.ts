// Player-facing text for the building panel: health, what the building makes and who works there, housing, storage
// and soldier room. No DOM.
import type { TextPick } from '../i18n/messages';
import type { SoldierSummary } from '../sim/army';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { KEEP_CONFIG } from '../sim/keep-config';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import type { PopulationSummary } from '../sim/population';
import type { ProductionState } from '../sim/production';
import { RESOURCE_KINDS } from '../sim/resource-kind';
import type { HitPoints } from '../sim/structures';
import { peasantCountText, productionStatusText } from './status-text';

/** What the building panel shows of one building. */
export interface BuildingInfoView {
  readonly upgraded?: boolean;
  readonly kind: ObjectKind;
  readonly hitPoints: HitPoints | null;
  readonly production: ProductionState | null;
  readonly population: PopulationSummary;
  readonly soldiers: SoldierSummary;
  /** True for another slot's building: the panel shows only its health. */
  readonly enemy: boolean;
}


/** The panel's lines for `view`, top to bottom; for an enemy building only its health. */
export function buildingInfoLines(view: BuildingInfoView): TextPick[] {
  const info = OBJECT_KINDS[view.kind];
  const lines: TextPick[] = [];
  const { hitPoints, production, population } = view;
  if (hitPoints) lines.push((m) => m.panel.health(hitPoints.current, hitPoints.max));
  if (view.enemy) return lines;
  if (info.production) {
    const { resource, yield: amount, cycleTicks } = info.production;
    lines.push((m) => m.panel.makes(`${amount} ${m.build.amounts[resource]}`, cycleTicks / TICKS_PER_SECOND));
  }
  if (production) lines.push(...productionLines(production));
  if (info.housing > 0) lines.push((m) => m.panel.houses(info.housing, peasantCountText(population)));
  const stored = RESOURCE_KINDS.filter((k) => info.storage[k] > 0);
  if (stored.length > 0) {
    lines.push((m) => m.panel.stores(stored.map((k) => `${info.storage[k]} ${m.build.amounts[k]}`).join(', ')));
  }
  if (view.kind === ObjectKind.Keep) {
    const { soldiers, workplaces } = KEEP_CONFIG.upgraded;
    const kinds = [ObjectKind.WoodcutterHut, ObjectKind.Quarry, ObjectKind.IronMine] as const;
    lines.push((m) => view.upgraded ? m.panel.upgraded : m.panel.upgradeBenefits);
    lines.push((m) => m.panel.soldiers(view.upgraded ? String(soldiers) : view.soldiers.room + ' → ' + soldiers));
    for (const kind of kinds) {
      const current = view.upgraded ? '' : KEEP_CONFIG.base.workplaces[kind] + ' → ';
      lines.push((m) => m.names.objects[kind] + ' · ' + current + workplaces[kind]);
    }
  }
  return lines;
}

/** `Worker: working · 40%`, plus a hint while the building has no worker. */
function productionLines(state: ProductionState): TextPick[] {
  const progress = state.status === 'working' ? Math.floor((100 * state.progress) / state.cycleTicks) : null;
  const status = productionStatusText(state.status);
  const lines: TextPick[] = [(m) => m.panel.worker(status(m), progress)];
  if (state.status === 'noWorker') lines.push((m) => m.panel.noWorker);
  if (state.status === 'workerCannotReach') lines.push((m) => m.panel.workerCannotReach);
  return lines;
}
