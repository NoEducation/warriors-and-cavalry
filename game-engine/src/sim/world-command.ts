// Commands that change a World, and what they report back. All plain serialisable data.
import type { PlayerCommandSchema, WorldCommandSchema } from './command-schema';
import type { MapObject } from './map-object';
import type { ResearchFailure } from './research';
import type { ResourceAmounts } from './resource-kind';
import type { Technology } from './technology';

/** Why an object cannot be placed at a position. */
export type PlacementFailure =
  | 'NotBuildable'
  | 'OutOfBounds'
  | 'BadTerrain'
  | 'Occupied'
  | 'TooSteep'
  | 'NeedsQuarryGround'
  | 'NeedsIronOre'
  | 'NeedsWall'
  | 'BlocksKeepDoor'
  | 'OutsideHomeArea'
  | 'InOtherHomeArea'
  | 'NotDuringOpening'
  | 'BuildingLimit'
  | 'NotResearched'
  | 'AlreadyPlaced'
  | 'OneKeepOnly'
  | 'EnemyNearby'
  | 'GameOver';

/**
 * How a war match stands. `out` lists the slots whose castle has fallen, `beaten` those whose whole team is out (nothing
 * can win it for them any more), and `winners`, once ended, every slot of the winning team, a fallen ally included
 * (none for a draw); all ascending.
 */
export interface OutcomeView {
  readonly phase: 'playing' | 'ended';
  readonly winners: readonly number[];
  readonly out: readonly number[];
  readonly beaten: readonly number[];
}

export type PlacementCheck = { readonly ok: true } | { readonly ok: false; readonly reason: PlacementFailure };

/** A command that changes a World; its shape is `WorldCommandSchema` (see `command-schema.ts`). */
export type WorldCommand = typeof WorldCommandSchema.Type;

/** Commands that add or remove a recruit at a Barracks. */
export type TrainingCommand = Extract<WorldCommand, { type: 'trainUnit' | 'cancelTraining' }>;

/** The commands that start a technology, line it up or take it out of the queue. */
export type ResearchCommand = Extract<WorldCommand, { type: 'research' | 'queueResearch' | 'unqueueResearch' }>;

/** The commands that give player soldiers an order. */
export type OrderCommand = Extract<WorldCommand, { type: 'orderMove' | 'orderAttack' }>;

/** The command that changes how soldiers behave on their own. */
export type StanceCommand = Extract<WorldCommand, { type: 'setStance' }>;

/** A successful training queue change: the Barracks' queue is now `queued` long. */
export interface TrainUnitSuccess {
  readonly ok: true;
  readonly queued: number;
}

/** A successful `orderMove`, `orderAttack` or `setStance`: `ordered` units got it. */
export interface OrderSuccess {
  readonly ok: true;
  readonly ordered: number;
}

/** A successful `research` (`technology` is paid for and under way), `queueResearch` (lined up) or `unqueueResearch` (taken out). */
export interface ResearchSuccess {
  readonly ok: true;
  readonly technology: Technology;
}

/** A building that may be repaired now, and what that costs. */
export interface RepairCheck {
  readonly ok: true;
  readonly cost: ResourceAmounts;
}

/** The command that builds a line of wall pieces. */
export type PlaceWallLineCommand = Extract<WorldCommand, { type: 'placeWallLine' }>;

/** The commands that add or remove exactly one object. */
export type ObjectCommand = Extract<WorldCommand, { type: 'placeBuilding' | 'demolish' }>;

/** A successful `placeBuilding` or `demolish`: the object that was added or removed. */
export interface ObjectCommandSuccess {
  readonly ok: true;
  readonly object: MapObject;
}

/**
 * A successful `placeWallLine`: `placed` pieces were built or raised from a lower wall and `repaired` damaged ones restored; `skipped` walked tiles failed a placement rule before
 * placing stopped; `unpaid` valid tiles, from the first one the stone did not cover to the end of the line, were not
 * built or repaired.
 */
export interface WallLineSuccess {
  readonly ok: true;
  readonly placed: number;
  readonly repaired: number;
  readonly skipped: number;
  readonly unpaid: number;
}

/** Why a command failed. */
export interface CommandFailure {
  readonly ok: false;
  readonly reason:
    | PlacementFailure
    | ResearchFailure
    | 'NotEnoughResources'
    | 'CannotUpgradeKeep'
    | 'UnknownObject'
    | 'NotDemolishable'
    | 'NotDamaged'
    | 'KeepDuringOpening'
    | 'UnknownCommand'
    | 'StructuresOnly'
    | 'NotABarracks'
    | 'RecruitGone'
    | 'QueueFull'
    | 'NoSoldierRoom'
    | 'NoUnits'
    | 'UnknownUnit'
    | 'NotYours';
}

/** What `placeBuilding`, `demolish`, `upgradeKeep` and `repair` report. */
export type ObjectCommandResult = ObjectCommandSuccess | CommandFailure;

/** The slot is out of the match; what it had goes on the next tick. */
export interface ResignSuccess {
  readonly ok: true;
}

/**
 * What a command reports. `NotEnoughResources` means the placement fits but its cost cannot be paid;
 * `UnknownCommand` means the command does not match `WorldCommandSchema` (an unknown `type` or kind, a missing field,
 * a coordinate or id that is not a safe integer, an attack not naming exactly one target), or the slot it was applied as is not a playing player slot.
 */
export type CommandResult = ResignSuccess | ObjectCommandSuccess | WallLineSuccess | TrainUnitSuccess | OrderSuccess | ResearchSuccess | CommandFailure;

/** Delivered to World listeners for every object added or removed. */
export interface WorldChange {
  /**
   * `chopped`: a round of wood was taken from the tree `object`, which still stands. `captured`: the building
   * `object` (same id and place) now belongs to `object.owner`.
   * `upgraded`: a keep got its tower or was rebuilt, research raised the building's `level`, or a wall was raised to a better kind. `repaired`: the building is back at its full hit points.
   */
  readonly type: 'added' | 'removed' | 'chopped' | 'captured' | 'upgraded' | 'repaired';
  readonly object: MapObject;
}

/** A command and the player slot that issued it; its shape is `PlayerCommandSchema`. */
export type PlayerCommand = typeof PlayerCommandSchema.Type;
