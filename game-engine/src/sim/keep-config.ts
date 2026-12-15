import { BUILDING_LIMITS, type BuildingLimits } from './building-limits';
import { ObjectKind } from './object-kind';
import { resources } from './resource-kind';

export interface KeepLimits {
  readonly soldiers: number;
  readonly buildings: BuildingLimits;
}

export const KEEP_CONFIG = Object.freeze({
  cost: resources(80, 80, 0),
  base: Object.freeze({
    soldiers: 100,
    buildings: BUILDING_LIMITS,
  }),
  upgraded: Object.freeze({
    soldiers: 150,
    buildings: Object.freeze({
      ...BUILDING_LIMITS,
      [ObjectKind.WoodcutterHut]: 14,
      [ObjectKind.Quarry]: 7,
      [ObjectKind.IronMine]: 5,
    }),
  }),
});
