// Player-facing text for the building panel: health, what the building makes and who works there, housing, storage
// and soldier room. No DOM.
import type { TextPick } from '../i18n/messages';
import { storageOf } from '../sim/building-storage';
import type { SoldierSummary } from '../sim/army';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { areaReach, keepLimits } from '../sim/keep-config';
import type { KeepStage } from '../sim/keep-stage';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import type { PopulationSummary } from '../sim/population';
import { productionAt } from '../sim/production-levels';
import type { ProductionState } from '../sim/production';
import { RESOURCE_KINDS } from '../sim/resource-kind';
import type { HitPoints } from '../sim/structures';
import { Technology } from '../sim/technology';
import type { WorkerWait } from '../sim/worker-forecast';
import { peasantCountText, productionStatusText, waitSeconds } from './status-text';

/** What the building panel shows of one building. */
export interface BuildingInfoView {
  /** How far a Keep has been built up; 0 when left out. */
  readonly stage?: KeepStage;
  /** Whether the gothic keep has been researched. */
  readonly gothicReady?: boolean;
  readonly kind: ObjectKind;
  /** How far research has improved it; 0 when left out. */
  readonly level?: number;
  readonly hitPoints: HitPoints | null;
  readonly production: ProductionState | null;
  /** Why nobody works there yet; left out or null when its worker is there. */
  readonly workerWait?: WorkerWait | null;
  readonly population: PopulationSummary;
  readonly soldiers: SoldierSummary;
  /** True for another slot's building: the panel shows only its health. */
  readonly enemy: boolean;
}


export interface BuildingLine {
  readonly text: TextPick;
  /** True for the line that must stand out: what an upgrade unlocks. */
  readonly unlocks?: boolean;
  /** True for the line that explains the worker's absence: it keeps its room while empty, so the panel keeps its size. */
  readonly explains?: boolean;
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
  if (production) lines.push(...productionLines(production, view.workerWait ?? null));
  if (info.housing > 0) lines.push({
    text: (m) => m.panel.houses(info.housing, peasantCountText(population)),
    gauge: { type: 'capacity', value: population.count, max: population.housing },
  });
  const storage = storageOf({ kind: view.kind, upgraded: (view.stage ?? 0) > 0, gothic: view.stage === 2, level: view.level });
  const stored = RESOURCE_KINDS.filter((k) => storage[k] > 0);
  if (stored.length > 0) {
    lines.push({ text: (m) => m.panel.stores(stored.map((k) => `${storage[k]} ${m.build.amounts[k]}`).join(', ')) });
  }
  if (view.kind === ObjectKind.Keep) lines.push(...keepLines(view.stage ?? 0, view.gothicReady === true));
  return lines;
}

/** What a Keep at `stage` allows, and what its next upgrade would, where that can be built now. */
function keepLines(stage: KeepStage, gothicReady: boolean): BuildingLine[] {
  const lines: BuildingLine[] = [];
  if (stage === 0) lines.push({ text: (m) => m.panel.upgradeUnlocks, unlocks: true });
  if (stage === 1) lines.push({ text: (m) => gothicReady ? m.panel.gothicReady : m.panel.gothicNeeds(m.technology.names[Technology.GothicKeep]), unlocks: true });
  const upgradable = stage === 0 || (stage === 1 && gothicReady);
  const now = keepLimits(stage);
  const next = upgradable ? keepLimits(stage === 0 ? 1 : 2) : null;
  const step = (before: number, after: number | undefined): string => after === undefined ? String(before) : `${before} → ${after}`;
  lines.push({ text: (m) => upgradable ? m.panel.upgradeBenefits : stage === 1 ? m.panel.upgraded : m.panel.gothic });
  lines.push({ text: (m) => m.panel.buildingArea(step(areaReach(now), next ? areaReach(next) : undefined)) });
  lines.push({ text: (m) => m.panel.soldiers(step(now.soldiers, next?.soldiers)) });
  for (const kind of [ObjectKind.WoodcutterHut, ObjectKind.Quarry, ObjectKind.IronMine] as const) {
    lines.push({ text: (m) => m.names.objects[kind] + ' · ' + step(now.buildings[kind]!, next?.buildings[kind]) });
  }
  return lines;
}

/** `Worker: working · 40%`, then why the building has no worker yet, empty when it has one. */
function productionLines(state: ProductionState, wait: WorkerWait | null): BuildingLine[] {
  const progress = state.status === 'working' ? Math.floor((100 * state.progress) / state.cycleTicks) : null;
  const status = productionStatusText(state.status);
  return [{
    text: (m) => m.panel.worker(status(m), progress),
    gauge: progress === null ? undefined : { type: 'work', value: state.progress, max: state.cycleTicks },
  }, {
    text: (m) => wait ? m.panel.workerWait[wait.reason](waitSeconds(wait) ?? 0) : '',
    explains: true,
  }];
}
