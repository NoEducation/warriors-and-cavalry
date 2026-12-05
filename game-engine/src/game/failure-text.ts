// Player-facing text for every reason a command can fail. No DOM.
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { RESOURCE_NAMES } from '../sim/resource-kind';
import type { World } from '../sim/world';
import type { CommandResult, WorldCommand } from '../sim/world-command';

/** Why a command failed. */
export type FailureReason = Extract<CommandResult, { ok: false }>['reason'];

/** The text shown after `Cannot build:` or `Cannot demolish:` for each failure reason. */
export const REASON_TEXT: Record<FailureReason, string> = {
  NotBuildable: 'not buildable',
  OutOfBounds: 'out of bounds',
  BadTerrain: 'bad terrain',
  Occupied: 'occupied',
  TooSteep: 'too steep',
  NeedsQuarryGround: 'needs quarry ground',
  NeedsIronOre: 'needs iron ore',
  NeedsWall: 'must stand beside a wall or tower',
  OutsideHomeArea: 'build inside your home area',
  InOtherHomeArea: "too close to another lord's castle",
  NotDuringOpening: 'raise your castle first',
  AlreadyPlaced: 'already placed',
  OneKeepOnly: 'you already have a keep',
  GameOver: 'the game is over',
  // Used only if the economy cannot name the missing resource; `click` normally says `not enough wood` etc.
  NotEnoughResources: 'not enough resources',
  UnknownObject: 'nothing here',
  NotDemolishable: 'trees cannot be removed',
  KeepDuringOpening: 'the keep stays during the opening',
  UnknownCommand: 'unknown command',
  NotABarracks: 'not a barracks',
  QueueFull: 'the queue is full',
  NoSoldierRoom: 'no room for more soldiers: build a barracks',
  NoUnits: 'no soldiers selected',
  UnknownUnit: 'no enemy there',
  NotYours: 'that belongs to another player',
};

/** Why `trainUnit` failed, as the player reads it, where it differs from `REASON_TEXT`. */
const TRAIN_FAILURE_TEXT: Partial<Record<FailureReason, string>> = {
  NotEnoughResources: 'not enough food or wood',
  NoSoldierRoom: 'no room for more soldiers: build another barracks',
};

/** The reason text for a rejected placement of `kind` in `world`; a cost that cannot be paid names the first resource that falls short. */
export function buildFailureText(world: World, kind: ObjectKind, reason: FailureReason): string {
  if (reason !== 'NotEnoughResources') return REASON_TEXT[reason];
  const missing = world.economy.missing(OBJECT_KINDS[kind].cost);
  return missing === null ? REASON_TEXT[reason] : `not enough ${RESOURCE_NAMES[missing]}`;
}

/** The text after `Cannot train:` for `reason`. */
export function trainFailureText(reason: FailureReason): string {
  return TRAIN_FAILURE_TEXT[reason] ?? REASON_TEXT[reason];
}

/**
 * The whole message for the home player's `command` that failed in `world` for `reason`, as each controller words
 * it. Use for a command that failed when its turn was applied (online matches).
 */
export function commandFailureText(world: World, command: WorldCommand, reason: FailureReason): string {
  switch (command.type) {
    case 'placeBuilding':
      return `Cannot build: ${buildFailureText(world, command.kind, reason)}`;
    case 'placeWallLine':
      return `Cannot build: ${buildFailureText(world, ObjectKind.Wall, reason)}`;
    case 'demolish':
      return `Cannot demolish: ${REASON_TEXT[reason]}`;
    case 'trainUnit':
      return `Cannot train: ${trainFailureText(reason)}`;
    default:
      return 'Cannot order: no way there';
  }
}
