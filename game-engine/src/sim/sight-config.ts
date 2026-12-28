// How far everything a player owns sees through the fog of war.
import { ObjectKind } from './object-kind';
import { UnitKind } from './unit-kind';

/** Radii in tiles; frozen, tune by editing the source. Separate from `sight` in `UNIT_KINDS`, which decides fights. */
export const SIGHT_CONFIG = Object.freeze({
  /** A soldier on foot, and any kind without its own entry below. */
  unit: 22,
  units: Object.freeze({
    [UnitKind.LightCavalry]: 40,
    [UnitKind.MountedKnight]: 28,
    [UnitKind.Archer]: 36,
    [UnitKind.Crossbowman]: 34,
    [UnitKind.Catapult]: 16,
    [UnitKind.BatteringRam]: 16,
  }) as Readonly<Partial<Record<UnitKind, number>>>,
  worker: 16,
  /** How far past its own edge the home area is explored, so its ring shows. */
  homeMargin: 3,
  /** A building without its own entry below, measured from its middle. */
  building: 22,
  buildings: Object.freeze({
    [ObjectKind.Keep]: 52,
    [ObjectKind.Tower]: 42,
    [ObjectKind.RoundTower]: 42,
    [ObjectKind.GreatGate]: 28,
    [ObjectKind.ThinWall]: 16,
    [ObjectKind.LowWall]: 16,
    [ObjectKind.Wall]: 16,
    [ObjectKind.GreatWall]: 18,
    [ObjectKind.Stairs]: 16,
  }) as Readonly<Partial<Record<ObjectKind, number>>>,
  /** What is left of every radius above at full night; it shrinks and grows back with the light. */
  nightShare: 0.55,
  /** Ticks between two looks around. */
  refreshTicks: 2,
  /** Ticks a tile stays in sight after the last look at it, so edges do not flicker and last moments are seen. */
  lingerTicks: 10,
});
