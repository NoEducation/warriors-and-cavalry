import { ObjectKind } from './object-kind';

/** Standing buildings per owner. Castle defences have no placement cap. */
export type BuildingLimits = Readonly<Partial<Record<ObjectKind, number>>>;

/** How many more buildings a player may place; `World` is one, for its home player. */
export interface BuildingRoom {
  readonly buildingLimits: BuildingLimits;
  /** How many more of `kind` may be placed; null when there is no limit. */
  buildingsLeft(kind: ObjectKind): number | null;
}

export const BUILDING_LIMITS: BuildingLimits = Object.freeze({
  [ObjectKind.Keep]: 1,
  [ObjectKind.Hovel]: 12,
  [ObjectKind.WoodcutterHut]: 10,
  [ObjectKind.WheatFarm]: 10,
  [ObjectKind.Quarry]: 5,
  [ObjectKind.Barracks]: 4,
  [ObjectKind.SiegeWorkshop]: 4,
  [ObjectKind.Blacksmith]: 4,
  [ObjectKind.Armourer]: 4,
  [ObjectKind.IronMine]: 3,
});
