// Player-facing text for the building panel: health, what the building makes and who works there, housing, storage
// and soldier room. No DOM.
import type { TextPick } from '../i18n/messages';
import type { SoldierSummary } from '../sim/army';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { KEEP_CONFIG } from '../sim/keep-config';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import type { PopulationSummary } from '../sim/population';
import { productionAt } from '../sim/production-levels';
import type { ProductionState } from '../sim/production';
import { RESOURCE_KINDS } from '../sim/resource-kind';
import type { HitPoints } from '../sim/structures';
import { peasantCountText, productionStatusText } from './status-text';

/** What the building panel shows of one building. */
export interface BuildingInfoView {
  readonly upgraded?: boolean;
  readonly kind: ObjectKind;
  /** How far research has improved it; 0 when left out. */
  readonly level?: number;
  readonly hitPoints: HitPoints | null;
  readonly production: ProductionState | null;
  readonly population: PopulationSummary;
  readonly soldiers: SoldierSummary;
  /** True for another slot's building: the panel shows only its health. */
  readonly enemy: boolean;
}


export interface BuildingLine {
  readonly text: TextPick;
  /** True for the line that must stand out: what an upgrade unlocks. */
  readonly unlocks?: boolean;
  readonly gauge?: BuildingGauge;
}

export interface BuildingGauge {
  readonly type: 'health' | 'work' | 'capacity';
  readonly value: number;
  readonly max: number;
}

/** The panel's lines for `view`, top to bottom; for an enemy building only its health. */
export function buildingInfoLines(view: BuildingInfoView): BuildingLine[] {
  const info = OBJECT_KINDS[view.kind];
  const lines: BuildingLine[] = [];
  const { hitPoints, production, population } = view;
  if (hitPoints) lines.push({
    text: (m) => m.panel.health(hitPoints.current, hitPoints.max),
    gauge: { type: 'health', value: hitPoints.current, max: hitPoints.max },
  });
  if (view.enemy) return lines;
  const income = productionAt(view.kind, view.level);
  if (income) {
    const { resource, yield: amount, cycleTicks } = income;
    lines.push({ text: (m) => m.panel.makes(`${amount} ${m.build.amounts[resource]}`, cycleTicks / TICKS_PER_SECOND) });
  }
  if (production) lines.push(...productionLines(production));
  if (info.housing > 0) lines.push({
    text: (m) => m.panel.houses(info.housing, peasantCountText(population)),
    gauge: { type: 'capacity', value: population.count, max: population.housing },
  });
  const stored = RESOURCE_KINDS.filter((k) => info.storage[k] > 0);
  if (stored.length > 0) {
    lines.push({ text: (m) => m.panel.stores(stored.map((k) => `${info.storage[k] * (view.upgraded ? 2 : 1)} ${m.build.amounts[k]}`).join(', ')) });
  }
  if (view.kind === ObjectKind.Keep) {
    const { soldiers, buildings } = KEEP_CONFIG.upgraded;
    const kinds = [ObjectKind.WoodcutterHut, ObjectKind.Quarry, ObjectKind.IronMine] as const;
    if (!view.upgraded) lines.push({ text: (m) => m.panel.upgradeUnlocks, unlocks: true });
    lines.push({ text: (m) => view.upgraded ? m.panel.upgraded : m.panel.upgradeBenefits });
    lines.push({ text: (m) => m.panel.soldiers(view.upgraded ? String(soldiers) : view.soldiers.room + ' → ' + soldiers) });
    for (const kind of kinds) {
      const current = view.upgraded ? '' : KEEP_CONFIG.base.buildings[kind] + ' → ';
      lines.push({ text: (m) => m.names.objects[kind] + ' · ' + current + buildings[kind] });
    }
  }
  return lines;
}

/** `Worker: working · 40%`, plus a hint while the building has no worker. */
function productionLines(state: ProductionState): BuildingLine[] {
  const progress = state.status === 'working' ? Math.floor((100 * state.progress) / state.cycleTicks) : null;
  const status = productionStatusText(state.status);
  const lines: BuildingLine[] = [{
    text: (m) => m.panel.worker(status(m), progress),
    gauge: progress === null ? undefined : { type: 'work', value: state.progress, max: state.cycleTicks },
  }];
  if (state.status === 'noWorker') lines.push({ text: (m) => m.panel.noWorker });
  if (state.status === 'workerCannotReach') lines.push({ text: (m) => m.panel.workerCannotReach });
  if (state.status === 'workplaceDangerous') lines.push({ text: (m) => m.panel.workplaceDangerous });
  return lines;
}
