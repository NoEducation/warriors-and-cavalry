// What the army needs to know about, and may do to, the world it fights in.
import type { ArmySkills } from './army-skills';
import type { HomeArea } from './home-area';
import type { Economy } from './economy';
import type { MapObject } from './map-object';
import type { Owner } from './owner';
import type { UnitKind } from './unit-kind';
import type { PeasantView } from './peasant-view';
import type { PopulationHost } from './population-host';

/** The world as `Army` and its helpers see it. `World` builds one. */
export interface ArmyHost extends PopulationHost {
  /** Whether the ground would be passable without buildings. */
  isPassable(tx: number, ty: number): boolean;
  /** The level `owner`'s soldiers of `kind` have; 0 for an owner that is not a playing slot. */
  unitLevel(owner: Owner, kind: UnitKind): number;
  /** What `owner`'s whole army has learned; nothing for an owner that is not a playing slot. */
  armySkills(owner: Owner): ArmySkills;
  /** Whether `owner` has the technology soldiers of `kind` need, if any. */
  canTrain(owner: Owner, kind: UnitKind): boolean;
  /** Shared limit for living and queued soldiers. */
  soldierLimit(owner: Owner): number;
  /** Slot `owner`'s economy, which its training pays from; null for an owner that is not a playing slot. */
  economyOf(owner: Owner): Economy | null;
  /** Ticks run so far (the tick being run, while the army ticks). */
  readonly tickCount: number;
  /** All peasants in ascending id order. */
  peasants(): Iterable<PeasantView>;
  /** The peasant `id`, or undefined when there is none. */
  peasantById(id: number): PeasantView | undefined;
  /** Takes `amount` hit points from peasant `id`; it dies at 0 (removed at the end of the army's tick). */
  damagePeasant(id: number, amount: number): void;
  /** Takes one hit point from building `id` per `hardness` of `amount`; at 0 it is removed (no refund). True when it has just fallen. */
  damageBuilding(id: number, amount: number, hardness: number): boolean;
  /** True when `id` is a standing building that can be attacked. */
  isAttackable(id: number): boolean;
  /** Removes the peasants killed this tick. Call at the end of the army's tick. */
  removeDeadPeasants(): void;
  /** The player's home area, outside which raider waves appear; null in a world without a match. */
  readonly homeArea: HomeArea | null;
  /** Standing buildings in ascending id order. */
  objects(): Iterable<MapObject>;
}
