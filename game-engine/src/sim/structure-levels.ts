// How much damage a building takes before it falls, at each level its realm has researched.
import { OBJECT_KINDS, ObjectKind } from './object-kind';

/** Hit points at level 1, 2… of the kinds research strengthens; level 0 is `ObjectKindInfo.hitPoints`. */
const LEVELS: Partial<Record<ObjectKind, readonly number[]>> = Object.freeze({
  [ObjectKind.Wall]: Object.freeze([225, 300]),
  [ObjectKind.Gate]: Object.freeze([320]),
  [ObjectKind.Tower]: Object.freeze([550, 700]),
});

/** The full hit points of a building of `kind` at `level` (its last level at most); 0 when it cannot be attacked. */
export function hitPointsAt(kind: ObjectKind, level = 0): number {
  const levels = LEVELS[kind];
  return levels && level > 0 ? levels[Math.min(level, levels.length) - 1] : OBJECT_KINDS[kind].hitPoints;
}
