// How far everything a player owns sees through the fog of war.
import { ObjectKind } from './object-kind';
import { UnitKind } from './unit-kind';

/** Radii in tiles; frozen, tune by editing the source. Separate from `sight` in `UNIT_KINDS`, which decides fights. */
export const SIGHT_CONFIG = Object.freeze({
  /** A soldier on foot, and any kind without its own entry below. */
  unit: 11,
  units: Object.freeze({
    [UnitKind.LightCavalry]: 20,
    [UnitKind.MountedKnight]: 14,
    [UnitKind.Archer]: 18,
    [UnitKind.Crossbowman]: 17,
    [UnitKind.Catapult]: 8,
    [UnitKind.BatteringRam]: 8,
  }) as Readonly<Partial<Record<UnitKind, number>>>,
  worker: 8,
  /** How far past its own edge the home area is explored, so its ring shows. */
  homeMargin: 3,
  /** A building without its own entry below, measured from its middle. */
  building: 11,
  buildings: Object.freeze({
    [ObjectKind.Keep]: 26,
    [ObjectKind.Tower]: 21,
    [ObjectKind.GreatGate]: 14,
    [ObjectKind.Wall]: 8,
    [ObjectKind.Stairs]: 8,
  }) as Readonly<Partial<Record<ObjectKind, number>>>,
  /** Ticks between two looks around. */
  refreshTicks: 2,
  /** Ticks a tile stays in sight after the last look at it, so edges do not flicker and last moments are seen. */
  lingerTicks: 10,
});
