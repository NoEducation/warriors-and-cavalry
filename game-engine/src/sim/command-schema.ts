// The shape of every command, as Effect schemas: the one description of a command's fields, its type and its check.
// A command that does not match is malformed and answers `UnknownCommand`; the rules check everything else.
import * as Schema from 'effect/Schema';
import { FACINGS } from './facing';
import { ObjectKind } from './object-kind';
import { STANCES } from './stance';
import { TECHNOLOGY_LIST } from './technology';
import { UNIT_KIND_LIST } from './unit-kind';
import { WALL_KINDS } from './wall-kind';

/** A whole number a command may carry: tile coordinates, object, unit and slot ids (safe integers, no NaN). */
const Whole = Schema.Int;

const PlaceBuilding = Schema.Struct({
  type: Schema.Literal('placeBuilding'),
  kind: Schema.Literals(Object.values(ObjectKind)),
  tx: Whole,
  ty: Whole,
  /** Which way a turnable building faces; the automatic facing when left out; ignored for other kinds. */
  facing: Schema.optional(Schema.Literals(FACINGS)),
});

const UpgradeKeep = Schema.Struct({ type: Schema.Literal('upgradeKeep'), objectId: Whole });

const Research = Schema.Struct({ type: Schema.Literal('research'), technology: Schema.Literals(TECHNOLOGY_LIST) });

/** Lines a technology up to start by itself; it is paid for when it starts. */
const QueueResearch = Schema.Struct({ type: Schema.Literal('queueResearch'), technology: Schema.Literals(TECHNOLOGY_LIST) });

/** Takes a technology out of the queue, with the queued ones that need it. */
const UnqueueResearch = Schema.Struct({ type: Schema.Literal('unqueueResearch'), technology: Schema.Literals(TECHNOLOGY_LIST) });

const Demolish = Schema.Struct({ type: Schema.Literal('demolish'), objectId: Whole });

const Repair = Schema.Struct({ type: Schema.Literal('repair'), objectId: Whole });

const PlaceWallLine = Schema.Struct({
  type: Schema.Literal('placeWallLine'),
  kind: Schema.Literals(WALL_KINDS),
  fromTx: Whole,
  fromTy: Whole,
  toTx: Whole,
  toTy: Whole,
});

const TrainUnit = Schema.Struct({
  type: Schema.Literal('trainUnit'),
  barracksId: Whole,
  unitKind: Schema.Literals(UNIT_KIND_LIST),
});

const CancelTraining = Schema.Struct({
  type: Schema.Literal('cancelTraining'),
  barracksId: Whole,
  entryId: Whole,
});

const OrderMove = Schema.Struct({
  type: Schema.Literal('orderMove'),
  unitIds: Schema.Array(Whole),
  tx: Whole,
  ty: Whole,
});

/** An attack names exactly one target: an enemy unit or another player slot's building. */
const OrderAttack = Schema.Union([
  Schema.Struct({
    type: Schema.Literal('orderAttack'),
    unitIds: Schema.Array(Whole),
    targetUnitId: Whole,
    targetObjectId: Schema.optional(Schema.Never),
  }),
  Schema.Struct({
    type: Schema.Literal('orderAttack'),
    unitIds: Schema.Array(Whole),
    targetUnitId: Schema.optional(Schema.Never),
    targetObjectId: Whole,
  }),
]);

/** How the listed soldiers behave while they have no order. */
const SetStance = Schema.Struct({ type: Schema.Literal('setStance'), unitIds: Schema.Array(Whole), stance: Schema.Literals(STANCES) });

/** Gives the slot up, as if its Keep had fallen. The game server sends it for a player who left an online match. */
const Resign = Schema.Struct({ type: Schema.Literal('resign') });

/** Every command that changes a World. */
export const WorldCommandSchema = Schema.Union([PlaceBuilding, UpgradeKeep, Research, QueueResearch, UnqueueResearch, Demolish, Repair, PlaceWallLine, TrainUnit, CancelTraining, OrderMove, OrderAttack, SetStance, Resign]);

/** A command and the player slot that issued it. */
export const PlayerCommandSchema = Schema.Struct({ slot: Whole, command: WorldCommandSchema });

/** True when `value` is a well-formed command. `World.apply` calls it first; use it on any command from outside. */
export const isWorldCommand = Schema.is(WorldCommandSchema);

/** True when `value` is a slot with a well-formed command, e.g. one received from another player. */
export const isPlayerCommand = Schema.is(PlayerCommandSchema);
