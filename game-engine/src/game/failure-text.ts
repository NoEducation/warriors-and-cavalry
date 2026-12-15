// Player-facing text for every reason a command can fail, in the player's language. No DOM.
import type { FailureReason } from '../i18n/en/failures';
import type { TextPick } from '../i18n/messages';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { isSiege, UNIT_KINDS } from '../sim/unit-kind';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';

export type { FailureReason } from '../i18n/en/failures';

/** The reason text for a rejected placement of `kind` in `world`; a cost that cannot be paid names the first resource that falls short. */
export function buildFailureText(world: World, kind: ObjectKind, reason: FailureReason): TextPick {
  const missing = reason === 'NotEnoughResources' ? world.economy.missing(OBJECT_KINDS[kind].cost) : null;
  return missing === null ? (m) => m.failures.reasons[reason] : (m) => m.failures.notEnough[missing];
}

/** The text after `Cannot train:` for `reason`. */
export function trainFailureText(reason: FailureReason): TextPick {
  return (m) => (reason === 'NotEnoughResources' || reason === 'NoSoldierRoom' ? m.failures.train[reason] : m.failures.reasons[reason]);
}

/** The text after `Cannot demolish:` for `reason`. */
export function demolishFailureText(reason: FailureReason): TextPick {
  return (m) => m.failures.reasons[reason];
}

/**
 * The whole message for the home player's `command` that failed in `world` for `reason`, as each controller words
 * it. Use for a command that failed when its turn was applied (online matches).
 */
export function commandFailureText(world: World, command: WorldCommand, reason: FailureReason): TextPick {
  if (reason === 'StructuresOnly') return m => m.failures.reasons.StructuresOnly;
  if (command.type === 'trainUnit' && isSiege(command.unitKind) && reason === 'NotEnoughResources') {
    const missing = world.economy.missing(UNIT_KINDS[command.unitKind].cost);
    if (missing !== null) return m => m.failures.notEnough[missing];
  }
  switch (command.type) {
    case 'placeBuilding':
      return cannotBuild(buildFailureText(world, command.kind, reason));
    case 'placeWallLine':
      return cannotBuild(buildFailureText(world, ObjectKind.Wall, reason));
    case 'demolish':
      return cannotDemolish(demolishFailureText(reason));
    case 'upgradeKeep':
    case 'cancelTraining':
      return (m) => m.failures.reasons[reason];
    case 'trainUnit':
      return cannotTrain(trainFailureText(reason));
    default:
      return (m) => m.failures.cannotOrder;
  }
}

/** `Cannot build: …` around `why`. */
export function cannotBuild(why: TextPick): TextPick {
  return (m) => m.failures.cannotBuild(why(m));
}

/** `Cannot demolish: …` around `why`. */
export function cannotDemolish(why: TextPick): TextPick {
  return (m) => m.failures.cannotDemolish(why(m));
}

/** `Cannot train: …` around `why`. */
export function cannotTrain(why: TextPick): TextPick {
  return (m) => m.failures.cannotTrain(why(m));
}
