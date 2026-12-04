// Commands that change a World, and what they report back. All plain serialisable data.
import type { Facing } from './Facing';
import type { MapObject } from './MapObject';
import type { ObjectKind } from './ObjectKind';
import type { UnitKind } from './UnitKind';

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
  | 'OutsideHomeArea'
  | 'InOtherHomeArea'
  | 'NotDuringOpening'
  | 'AlreadyPlaced'
  | 'OneKeepOnly'
  | 'GameOver';

/** How a war match stands: playing, or ended with a winner (null for a draw); `out` lists the slots out, ascending. */
export interface OutcomeView {
  readonly phase: 'playing' | 'ended';
  readonly winner: number | null;
  readonly out: readonly number[];
}

export type PlacementCheck = { readonly ok: true } | { readonly ok: false; readonly reason: PlacementFailure };

export type WorldCommand =
  | {
      readonly type: 'placeBuilding';
      readonly kind: ObjectKind;
      readonly tx: number;
      readonly ty: number;
      /** Which way a turnable building faces; the automatic facing when left out; ignored for other kinds. */
      readonly facing?: Facing;
    }
  | { readonly type: 'demolish'; readonly objectId: number }
  | {
      readonly type: 'placeWallLine';
      readonly fromTx: number;
      readonly fromTy: number;
      readonly toTx: number;
      readonly toTy: number;
    }
  | { readonly type: 'trainUnit'; readonly barracksId: number; readonly unitKind: UnitKind }
  | { readonly type: 'orderMove'; readonly unitIds: readonly number[]; readonly tx: number; readonly ty: number }
  | {
      readonly type: 'orderAttack';
      readonly unitIds: readonly number[];
      /** The enemy unit to attack; give exactly one of this and `targetObjectId`. */
      readonly targetUnitId?: number;
      /** The enemy building to attack (another player slot's); give exactly one of this and `targetUnitId`. */
      readonly targetObjectId?: number;
    };

/** The command that pays for a soldier and queues it at a Barracks. */
export type TrainUnitCommand = Extract<WorldCommand, { type: 'trainUnit' }>;

/** The commands that give player soldiers an order. */
export type OrderCommand = Extract<WorldCommand, { type: 'orderMove' | 'orderAttack' }>;

/** A successful `trainUnit`: the Barracks' queue is now `queued` long. */
export interface TrainUnitSuccess {
  readonly ok: true;
  readonly queued: number;
}

/** A successful `orderMove` or `orderAttack`: `ordered` units got the order. */
export interface OrderSuccess {
  readonly ok: true;
  readonly ordered: number;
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
 * A successful `placeWallLine`: `placed` pieces were built; `skipped` walked tiles failed a placement rule before
 * placing stopped; `unpaid` valid tiles, from the first one the stone did not cover to the end of the line, were not
 * built.
 */
export interface WallLineSuccess {
  readonly ok: true;
  readonly placed: number;
  readonly skipped: number;
  readonly unpaid: number;
}

/** Why a command failed. */
export interface CommandFailure {
  readonly ok: false;
  readonly reason:
    | PlacementFailure
    | 'NotEnoughResources'
    | 'UnknownObject'
    | 'NotDemolishable'
    | 'KeepDuringOpening'
    | 'UnknownCommand'
    | 'NotABarracks'
    | 'UnknownUnitKind'
    | 'QueueFull'
    | 'NoSoldierRoom'
    | 'NoUnits'
    | 'UnknownUnit'
    | 'NotYours';
}

/** What `placeBuilding` and `demolish` report. */
export type ObjectCommandResult = ObjectCommandSuccess | CommandFailure;

/**
 * What a command reports. `NotEnoughResources` means the placement fits but its cost cannot be paid;
 * `UnknownCommand` means the command's `type` is not recognised, its fields are malformed (a wall line whose
 * coordinates are not safe integers), or the slot it was applied as is not a playing player slot.
 */
export type CommandResult = ObjectCommandSuccess | WallLineSuccess | TrainUnitSuccess | OrderSuccess | CommandFailure;

/** Delivered to World listeners for every object added or removed. */
export interface WorldChange {
  /**
   * `chopped`: a round of wood was taken from the tree `object`, which still stands. `captured`: the building
   * `object` (same id and place) now belongs to `object.owner`.
   */
  readonly type: 'added' | 'removed' | 'chopped' | 'captured';
  readonly object: MapObject;
}

/** Whether all four tile coordinates of a `placeWallLine` command are safe integers (not NaN, missing or huge). */
export function hasWholeTileCoordinates(command: PlaceWallLineCommand): boolean {
  const { fromTx, fromTy, toTx, toTy } = command;
  return [fromTx, fromTy, toTx, toTy].every((n) => Number.isSafeInteger(n));
}

/** A command and the player slot that issued it. */
export interface PlayerCommand {
  readonly slot: number;
  readonly command: WorldCommand;
}
