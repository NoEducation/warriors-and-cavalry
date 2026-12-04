// The minimap's colours. They are drawn from code on a canvas, so they live here rather than in colors.css.
import { type Owner, RAIDERS } from '../sim/owner';
import { TileType } from '../sim/tiles';

/** Terrain colour of each tile type, as [red, green, blue]. */
export const MINIMAP_TERRAIN: Record<TileType, readonly [number, number, number]> = {
  [TileType.Water]: [46, 84, 120],
  [TileType.Sand]: [196, 178, 122],
  [TileType.Grass]: [86, 128, 58],
  [TileType.Rock]: [122, 116, 108],
  [TileType.Quarry]: [168, 160, 146],
  [TileType.IronOre]: [126, 84, 64],
};

/** Colours of what the minimap draws over the terrain. */
export const MINIMAP_MARKS = {
  building: '#e8c46a',
  soldier: '#5aa0ff',
  raider: '#ff4a3a',
  view: '#ffffff',
  background: '#000000',
  homeArea: 'rgba(232, 196, 106, 0.45)',
  /** Each player slot's buildings and soldiers in a war match: blue, crimson, green, gold. */
  slots: Object.freeze(['#4a7ee0', '#e0404e', '#50b858', '#e8b840']),
} as const;

/**
 * The colour of a mark of `owner`'s (a building or a unit): the raiders' red for `RAIDERS`; in a war match, its
 * slot's colour; else `base`.
 */
export function markColor(owner: Owner | undefined, war: boolean, base: string): string {
  if (owner === RAIDERS) return MINIMAP_MARKS.raider;
  return (war && owner !== undefined ? MINIMAP_MARKS.slots[owner] : undefined) ?? base;
}
