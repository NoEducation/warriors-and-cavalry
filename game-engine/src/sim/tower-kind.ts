// The kinds of tower: the square one, and the round one with room for twice the soldiers on the same ground.
import { OBJECT_KINDS, ObjectKind } from './object-kind';

/** Every kind of tower. */
export const TOWER_KINDS: readonly ObjectKind[] = Object.freeze([ObjectKind.Tower, ObjectKind.RoundTower]);

/** Soldiers with a place of their own on each tile on top of a round tower; everywhere else a tile has one place. */
const ROUND_TOWER_ROOM = 2;

/** True for a tower of either kind: a lookout reached from the walls or by stairs, which can be captured. */
export function isTower(kind: ObjectKind | undefined): boolean {
  return kind === ObjectKind.Tower || kind === ObjectKind.RoundTower;
}

/** How many soldiers of a group take places on one tile of a building of `kind` before the next go elsewhere. */
export function roomPerTile(kind: ObjectKind | undefined): number {
  return kind === ObjectKind.RoundTower ? ROUND_TOWER_ROOM : 1;
}

/** How many soldiers have a place on top of a tower of `kind`. */
export function towerRoom(kind: ObjectKind): number {
  const { width, height } = OBJECT_KINDS[kind];
  return width * height * roomPerTile(kind);
}
