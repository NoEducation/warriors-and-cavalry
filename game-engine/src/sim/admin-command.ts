// The commands of admin mode (see `World.applyAdmin`). Kept apart from `WorldCommandSchema` on purpose: a player's
// command from the network can never be one of these.
import type { Owner } from './owner';
import type { ResourceKind } from './resource-kind';
import type { UnitKind } from './unit-kind';

/** Turns unlimited resources on or off. */
export interface SetUnlimitedCommand {
  readonly type: 'setUnlimited';
  readonly unlimited: boolean;
}

/** Adds `amount` of `kind` to the stores, past their capacity if need be. */
export interface GrantResourceCommand {
  readonly type: 'grantResource';
  readonly kind: ResourceKind;
  readonly amount: number;
}

/** Puts `count` units of `unitKind` for `owner` (a playing slot or the raiders) round tile (tx, ty). */
export interface PlaceUnitsCommand {
  readonly type: 'placeUnits';
  readonly owner: Owner;
  readonly unitKind: UnitKind;
  readonly count: number;
  readonly tx: number;
  readonly ty: number;
}

/** Finishes every technology at once. */
export interface FinishResearchCommand {
  readonly type: 'finishResearch';
}

export type AdminCommand = SetUnlimitedCommand | GrantResourceCommand | PlaceUnitsCommand | FinishResearchCommand;

/** What an admin command reports; `NoRoom`: nobody of that kind can stand at or near the tile. */
export type AdminResult = { readonly ok: true } | { readonly ok: false; readonly reason: 'GameOver' | 'NoRoom' | 'UnknownOwner' };
