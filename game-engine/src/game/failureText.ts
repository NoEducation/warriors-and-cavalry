// Player-facing text for every reason a command can fail. No DOM.
import type { CommandResult } from '../sim/WorldCommand';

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
  UnknownUnitKind: 'unknown soldier',
  QueueFull: 'the queue is full',
  NoSoldierRoom: 'no room for more soldiers: build a barracks',
  NoUnits: 'no soldiers selected',
  UnknownUnit: 'no enemy there',
  NotYours: 'that belongs to another player',
};
