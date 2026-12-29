import { BUILDING_LIMITS, type BuildingLimits } from './building-limits';
import { HOME_AREA_CONFIG } from './home-area-config';
import type { KeepStage } from './keep-stage';
import { ObjectKind } from './object-kind';
import { type ResourceAmounts, resources } from './resource-kind';

export interface KeepLimits {
  readonly soldiers: number;
  readonly buildings: BuildingLimits;
  /** Tiles the home area reaches past its starting radius (`HOME_AREA_CONFIG.radius`). Two neighbours' largest areas must not meet. */
  readonly areaGrowth: number;
}

export const KEEP_CONFIG = Object.freeze({
  /** The price of the first upgrade, which adds the corner tower. */
  cost: resources(80, 80, 0),
  /** The price of rebuilding an upgraded keep in the gothic style; it must fit the stores of an upgraded keep. */
  gothicCost: resources(200, 250, 0, 60),
  /** Hit points the gothic keep has on top of what research gives every keep. */
  gothicHitPoints: 600,
  /** Storage a keep gains with each level, that is with each keep technology. */
  levelStorage: resources(150, 150, 200, 100, 20, 20),
  base: Object.freeze({
    soldiers: 100,
    buildings: BUILDING_LIMITS,
    areaGrowth: 0,
  }),
  upgraded: Object.freeze({
    soldiers: 150,
    buildings: Object.freeze({
      ...BUILDING_LIMITS,
      [ObjectKind.WoodcutterHut]: 14,
      [ObjectKind.Quarry]: 7,
      [ObjectKind.IronMine]: 5,
    }),
    areaGrowth: 12,
  }),
  gothic: Object.freeze({
    soldiers: 200,
    buildings: Object.freeze({
      ...BUILDING_LIMITS,
      [ObjectKind.WoodcutterHut]: 18,
      [ObjectKind.Quarry]: 9,
      [ObjectKind.IronMine]: 7,
    }),
    areaGrowth: 24,
  }),
});

const LIMITS: readonly KeepLimits[] = [KEEP_CONFIG.base, KEEP_CONFIG.upgraded, KEEP_CONFIG.gothic];

/** How many soldiers and gathering buildings a realm may have, and how far its home area grows, while its best keep is at `stage`. */
export function keepLimits(stage: KeepStage): KeepLimits {
  return LIMITS[stage];
}

/** How many tiles from its middle a home area on a generated map reaches under `limits`. */
export function areaReach(limits: KeepLimits): number {
  return HOME_AREA_CONFIG.radius + limits.areaGrowth;
}

/** The price of raising a keep from `stage` to the next; null when there is no next. */
export function keepUpgradeCost(stage: KeepStage): ResourceAmounts | null {
  return stage === 0 ? KEEP_CONFIG.cost : stage === 1 ? KEEP_CONFIG.gothicCost : null;
}
