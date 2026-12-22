import { hash2 } from '../sim/rng';
import { PLAYER_COLORS, RAIDER_COLORS, type SoldierPalette } from './player-colors';
import { SOLDIER_POSE_CONFIG } from './soldier-pose';

/** Tunable values for drawing units. */
export const UNIT_RENDER_CONFIG = Object.freeze({
  initialCapacity: 64,
  /** How tall a soldier is to its shadow. */
  shadowHeight: 0.84,
  strikePoseTicks: SOLDIER_POSE_CONFIG.strikeTicks,
  /** Maximum offset from the tile centre, so units sharing a tile stand apart. */
  spread: 0.22,
  tunic: sides('tunic'),
  helmet: sides('helmet'),
  hood: sides('hood'),
  shield: sides('shield'),
});

/** One colour of every slot's palette and of the raiders'. */
function sides(part: keyof SoldierPalette): { readonly slots: readonly number[]; readonly raiders: number } {
  return Object.freeze({ slots: Object.freeze(PLAYER_COLORS.map((p) => p[part])), raiders: RAIDER_COLORS[part] });
}

/** How far unit `id` is drawn off its tile's centre along x (axis 0) or z (axis 1). */
export function unitSpreadOffset(id: number, axis: 0 | 1): number {
  return (hash2(0x5bead, id, axis) - 0.5) * 2 * UNIT_RENDER_CONFIG.spread;
}
