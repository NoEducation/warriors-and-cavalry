// Why an order failed, in English: the line the HUD shows after a rejected click.
import { ResourceKind } from '../../sim/resource-kind';
import type { CommandResult } from '../../sim/world-command';

/** Why a command failed. */
export type FailureReason = Extract<CommandResult, { ok: false }>['reason'];

export const failures = {
  cannotBuild: (why: string): string => `Cannot build: ${why}`,
  cannotDemolish: (why: string): string => `Cannot demolish: ${why}`,
  cannotRepair: (why: string): string => `Cannot repair: ${why}`,
  cannotTrain: (why: string): string => `Cannot train: ${why}`,
  cannotResearch: (why: string): string => `Cannot research: ${why}`,
  /** After `Cannot build:`, for ground under the fog of war. */
  unexplored: 'nobody has scouted this land yet',
  cannotOrder: 'Cannot order: no way there',
  wallPartial: (wall: string, placed: number, total: number, shortfall: string): string => `${wall}: ${placed} of ${total} built, ${shortfall}`,
  notEnough: {
    [ResourceKind.Wood]: 'not enough wood',
    [ResourceKind.Stone]: 'not enough stone',
    [ResourceKind.Food]: 'not enough food',
    [ResourceKind.Iron]: 'not enough iron',
    [ResourceKind.Swords]: 'not enough swords',
    [ResourceKind.Armour]: 'not enough armour',
  } as Record<ResourceKind, string>,
  /** Where training words a reason differently from `reasons`. */
  train: { NotEnoughResources: 'not enough food or wood', NoSoldierRoom: 'soldier limit reached' },
  reasons: {
    NeedsUpgradedKeep: 'research needs an upgraded keep',
    AlreadyResearched: 'already researched',
    ResearchBusy: 'another technology is being researched',
    NeedsTechnology: 'an earlier technology is needed first',
    AlreadyQueued: 'it is already in the queue',
    NotQueued: 'it is no longer in the queue',
    NotResearched: 'research its technology first',
    CannotUpgradeKeep: 'this keep cannot be upgraded further',
    NotBuildable: 'not buildable',
    OutOfBounds: 'out of bounds',
    BadTerrain: 'bad terrain',
    Occupied: 'occupied',
    TooSteep: 'too steep',
    NeedsQuarryGround: 'needs quarry ground',
    NeedsIronOre: 'needs iron ore',
    BlocksKeepDoor: "keep the way to the keep's door clear",
    NeedsWall: 'must stand beside a wall or tower',
    OutsideHomeArea: 'build inside your home area',
    InOtherHomeArea: "too close to another lord's castle",
    NotDuringOpening: 'raise your castle first',
    BuildingLimit: 'limit reached for this building type',
    AlreadyPlaced: 'already placed',
    OneKeepOnly: 'you already have a keep',
    EnemyNearby: 'an enemy is nearby',
    GameOver: 'the game is over',
    // Used only if the economy cannot name the missing resource; `notEnough` normally says which.
    NotEnoughResources: 'not enough resources',
    UnknownObject: 'nothing here',
    NotDemolishable: 'trees cannot be removed',
    NotDamaged: 'it is in good repair',
    KeepDuringOpening: 'the keep stays during the opening',
    UnknownCommand: 'unknown command',
    NotABarracks: 'this building cannot produce that unit',
    RecruitGone: 'This soldier is no longer in the queue.',
    QueueFull: 'the queue is full',
    NoSoldierRoom: 'soldier limit reached',
    StructuresOnly: 'Siege engines can only attack structures',
    NoUnits: 'no soldiers selected',
    UnknownUnit: 'no enemy there',
    NotYours: 'that belongs to another player',
  } satisfies Record<FailureReason, string> as Record<FailureReason, string>,
};
