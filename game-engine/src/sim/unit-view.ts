// What render, UI and game code may read of a soldier or raider, and the values it is described by.
import type { ArmySkills } from './army-skills';
import type { Owner } from './owner';
import type { Stance } from './stance';
import type { TileCoord } from './tile-coord';
import type { UnitKind } from './unit-kind';
import type { WalkerView } from './walker';

/** Every order, in checksum order. Raiders are always `idle` (they pick their own targets). */
export const UNIT_ORDERS = Object.freeze(['idle', 'move', 'attack'] as const);

/**
 * A player soldier's order: acting on its own by its stance, walking to a tile (ignoring enemies), or
 * attacking a named enemy unit or building.
 */
export type UnitOrder = (typeof UNIT_ORDERS)[number];

/** Every target type, in checksum order. */
export const TARGET_TYPES = Object.freeze(['unit', 'peasant', 'building'] as const);

/** What a unit is going for: a unit, a peasant or a building, by id. */
export interface UnitTarget {
  readonly type: (typeof TARGET_TYPES)[number];
  readonly id: number;
}

/** Tile of the attacker and footprint of the actual victim at the instant of a strike. For drawing only. */
export interface StrikeAim extends TileCoord {
  readonly fromTx: number;
  readonly fromTy: number;
  readonly width: number;
  readonly height: number;
  /** For the offset that separates soldiers sharing a tile. Null for workers and buildings. */
  readonly unitId: number | null;
}

/** Read-only view of a unit. */
export interface UnitView extends WalkerView {
  readonly owner: Owner;
  readonly kind: UnitKind;
  /** How far its kind has been improved by research: 0 for a plain soldier; see `unitStats`. */
  readonly level: number;
  /** What its whole army has learned; nothing for raiders. */
  readonly skills: ArmySkills;
  /** At 0 or below it is dead (it is removed at the end of the tick). */
  readonly hitPoints: number;
  /** Arrows and bolts that hit a battering ram since they last cost it a hit point; see `UnitKindInfo.shotsPerHitPoint`. */
  readonly shotsTaken: number;
  /** Ticks until it may strike again; 0 when ready. */
  readonly cooldown: number;
  readonly order: UnitOrder;
  /** What it walks to or strikes; null when it has none. */
  readonly target: UnitTarget | null;
  /** The tick of its last strike; -1 before its first. */
  readonly lastStrikeTick: number;
  /** Remains available after a death or a different order. Null before the first strike. */
  readonly lastStrikeAim: StrikeAim | null;
  /** Retained for animation and audio even when the strike destroyed the target. */
  readonly lastStrikeWithKnife: boolean;
  /** Ticks left before it searches again after a failed search; 0 when not waiting. */
  readonly waitTicks: number;
  /** The tile a `move` order walks it to; while idle, its post, which a defensive soldier returns to. */
  readonly moveTx: number;
  readonly moveTy: number;
  /** The tile its target stood on when its walk toward it was planned (a chase re-plans when it moves). */
  readonly chaseTx: number;
  readonly chaseTy: number;
  /** A unit or peasant it gave up chasing (out of reach), skipped until `ignoreTicks` run out; 0 for none; negative, the id of a building. */
  readonly ignoreId: number;
  readonly ignoreTicks: number;
  /** The building it breaks through on the way to the building it was ordered to attack; 0 for none. */
  readonly breachId: number;
  /** How it behaves while it has no order. */
  readonly stance: Stance;
  /** The unit that hit it lately, for `attackerTicks` more ticks; 0 for none. */
  readonly attackerId: number;
  readonly attackerTicks: number;
}
