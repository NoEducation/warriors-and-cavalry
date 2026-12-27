// Kinds of soldiers, and what each kind costs and can do.
import { ObjectKind } from './object-kind';
import { type ResourceAmounts, resources } from './resource-kind';
import type { StepPace } from './step-walker';

export const UnitKind = { Spearman: 1, Archer: 2, Knight: 3, Catapult: 4, BatteringRam: 5, Berserker: 6, Crossbowman: 7, MountedKnight: 8, LightCavalry: 9 } as const;
export type UnitKind = (typeof UnitKind)[keyof typeof UnitKind];

/** Every unit kind, in display and checksum order. */
export const UNIT_KIND_LIST: readonly UnitKind[] = Object.freeze([
  UnitKind.Spearman, UnitKind.LightCavalry, UnitKind.Archer, UnitKind.Crossbowman, UnitKind.Knight, UnitKind.MountedKnight, UnitKind.Catapult, UnitKind.BatteringRam,
]);

/** Siege engines fight structures only. */
export function isSiege(kind: UnitKind): boolean {
  return kind === UnitKind.Catapult || kind === UnitKind.BatteringRam;
}

/** Soldiers who shoot: they reach farther from high ground, need a clear shot and never walk after an enemy on their own. */
export function isRanged(kind: UnitKind): boolean {
  return kind === UnitKind.Archer || kind === UnitKind.Crossbowman;
}

/** Soldiers on horseback: faster, but they keep to the ground (no stairs, no towers). */
export function isMounted(kind: UnitKind): boolean {
  return kind === UnitKind.MountedKnight || kind === UnitKind.LightCavalry;
}

/** Soldiers who can go up stairs onto walls, towers and the keep roof: those on foot. */
export function canClimb(kind: UnitKind): boolean {
  return !isSiege(kind) && !isMounted(kind);
}

/** The only building allowed to queue this unit. */
export function trainedAt(kind: UnitKind): ObjectKind {
  return isSiege(kind) ? ObjectKind.SiegeWorkshop : ObjectKind.Barracks;
}

/** Static description of a unit kind. Distances are whole tiles, measured as `max(|dx|, |dy|)`. */
export interface UnitKindInfo {
  /** Paid at the Barracks when the soldier is queued. */
  readonly cost: ResourceAmounts;
  /** Ticks of training before it steps out of the Barracks. */
  readonly trainTicks: number;
  readonly hitPoints: number;
  /** Hit points one strike takes. */
  readonly damage: number;
  /** Ticks from one strike to the next. */
  readonly strikeTicks: number;
  /** Farthest distance it strikes at (on the ground). */
  readonly reach: number;
  /** Farthest distance it notices enemies at. */
  readonly sight: number;
  /** How fast it walks; absent for the usual pace of a man on foot. */
  readonly pace?: StepPace;
  /** How many people work a siege engine; absent for a soldier. They are part of it, not units. */
  readonly crew?: number;
  /** How many arrows or bolts take one hit point off a battering ram; absent for other kinds. */
  readonly shotsPerHitPoint?: number;
}

/** A horse covers ground twice as fast as a man on foot. */
export const MOUNTED_PACE: StepPace = Object.freeze({ straightStepTicks: 2, diagonalStepTicks: 3 });

/** Frozen; tune by editing the source. */
export const UNIT_KINDS: Readonly<Record<UnitKind, UnitKindInfo>> = Object.freeze({
  [UnitKind.Berserker]: Object.freeze({
    cost: resources(0, 0, 0), trainTicks: 0, hitPoints: 115, damage: 19, strikeTicks: 13, reach: 1, sight: 7,
  }),
  [UnitKind.Catapult]: Object.freeze({
    cost: resources(35, 10, 0), trainTicks: 220, hitPoints: 50, damage: 90, strikeTicks: 40, reach: 18, sight: 0, crew: 2,
  }),
  [UnitKind.BatteringRam]: Object.freeze({
    cost: resources(20, 0, 0), trainTicks: 140, hitPoints: 40, damage: 100, strikeTicks: 20, reach: 1, sight: 0, crew: 2, shotsPerHitPoint: 1,
  }),
  [UnitKind.Spearman]: Object.freeze({
    cost: resources(5, 0, 10),
    trainTicks: 100,
    hitPoints: 60,
    damage: 10,
    strikeTicks: 10,
    reach: 1,
    sight: 6,
  }),
  [UnitKind.Archer]: Object.freeze({
    cost: resources(10, 0, 12),
    trainTicks: 120,
    hitPoints: 35,
    damage: 6,
    strikeTicks: 15,
    reach: 12,
    sight: 16,
  }),
  // A heavy foot knight in plate: slow to train and costly in goods, it outlasts and outhits any Spearman.
  [UnitKind.Knight]: Object.freeze({
    cost: resources(0, 0, 20, 0, 1, 1),
    trainTicks: 200,
    hitPoints: 180,
    damage: 20,
    strikeTicks: 12,
    reach: 1,
    sight: 6,
  }),
  // Few, heavy bolts: slower and shorter than a bow, made for plate (see `matchups.ts`). Needs `Crossbows`.
  [UnitKind.Crossbowman]: Object.freeze({
    cost: resources(15, 0, 15, 5),
    trainTicks: 150,
    hitPoints: 45,
    damage: 45,
    strikeTicks: 50,
    reach: 11,
    sight: 16,
  }),
  // A spearman on a light horse: cheap and quick to raise, it sees far and rides down archers. Needs `LightHorse`.
  [UnitKind.LightCavalry]: Object.freeze({
    cost: resources(10, 0, 30),
    trainTicks: 130,
    hitPoints: 95,
    damage: 14,
    strikeTicks: 10,
    reach: 1,
    sight: 10,
    pace: MOUNTED_PACE,
  }),
  // A knight on a destrier (see `MOUNTED_PACE`). Needs `Destriers`.
  [UnitKind.MountedKnight]: Object.freeze({
    cost: resources(0, 0, 40, 5, 1, 1),
    trainTicks: 260,
    hitPoints: 240,
    damage: 26,
    strikeTicks: 12,
    reach: 1,
    sight: 8,
    pace: MOUNTED_PACE,
  }),
});
