import { ObjectKind } from './object-kind';

/** Standing buildings per owner. Castle defences have no placement cap. */
export type BuildingLimits = Readonly<Partial<Record<ObjectKind, number>>>;
export const BUILDING_LIMITS: BuildingLimits = Object.freeze({
  [ObjectKind.Keep]: 1,
  [ObjectKind.Hovel]: 12,
  [ObjectKind.WoodcutterHut]: 10,
  [ObjectKind.WheatFarm]: 10,
  [ObjectKind.Stockpile]: 6,
  [ObjectKind.Granary]: 6,
  [ObjectKind.Quarry]: 5,
  [ObjectKind.Barracks]: 4,
  [ObjectKind.SiegeWorkshop]: 4,
  [ObjectKind.Blacksmith]: 4,
  [ObjectKind.Armourer]: 4,
  [ObjectKind.IronMine]: 3,
});
