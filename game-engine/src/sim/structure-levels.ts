// How much damage a building takes before it falls, at each level its realm has researched.
import { KEEP_CONFIG } from './keep-config';
import type { MapObject } from './map-object';
import { isGate, OBJECT_KINDS, ObjectKind } from './object-kind';
import { isTower } from './tower-kind';
import { isWall } from './wall-kind';

/** Hit points at level 1, 2… of the kinds research strengthens; level 0 is `ObjectKindInfo.hitPoints`. */
const LEVELS: Partial<Record<ObjectKind, readonly number[]>> = Object.freeze({
  [ObjectKind.Wall]: Object.freeze([225, 300]),
  [ObjectKind.LowWall]: Object.freeze([120, 160]),
  [ObjectKind.GreatWall]: Object.freeze([450, 600]),
  [ObjectKind.Gate]: Object.freeze([320]),
  [ObjectKind.Tower]: Object.freeze([550, 700]),
  [ObjectKind.RoundTower]: Object.freeze([1100, 1400]),
  [ObjectKind.Keep]: Object.freeze([900, 1200, 1200]),
});

/** The level from which a Keep, bound in iron, shrugs off part of every blow, and the share of it that still lands. */
const IRONBOUND_KEEP = Object.freeze({ level: 3, percent: 75 });

/** How much of a blow lands on a building of `kind` at `level`, in percent. */
export function blowPercent(kind: ObjectKind, level = 0): number {
  return kind === ObjectKind.Keep && level >= IRONBOUND_KEEP.level ? IRONBOUND_KEEP.percent : 100;
}

/** The hit points a blow of `amount` takes from a building of `kind` at `level`: at least 1. */
export function blowTaken(kind: ObjectKind, level: number | undefined, amount: number): number {
  return Math.max(1, Math.floor((amount * blowPercent(kind, level)) / 100));
}

/** True for the pieces that close a castle off (walls, gates, towers): a soldier's weapon hardly hurts them. */
export function resistsSoldiers(kind: ObjectKind | undefined): boolean {
  return isWall(kind) || isGate(kind) || isTower(kind);
}

/** The full hit points of the building `object` as it stands: its level's, and more for a gothic keep. */
export function fullHitPoints(object: MapObject): number {
  return hitPointsAt(object.kind, object.level) + (object.gothic ? KEEP_CONFIG.gothicHitPoints : 0);
}

/** The full hit points of a building of `kind` at `level` (its last level at most); 0 when it cannot be attacked. */
export function hitPointsAt(kind: ObjectKind, level = 0): number {
  const levels = LEVELS[kind];
  return levels && level > 0 ? levels[Math.min(level, levels.length) - 1] : OBJECT_KINDS[kind].hitPoints;
}
