// The minimap's colours. They are drawn from code on a canvas, so they live here rather than in colors.css.
import { type Owner, RAIDERS } from '../sim/owner';
import { TileType } from '../sim/tiles';

/** Terrain colour of each tile type, as [red, green, blue]. */
export const MINIMAP_TERRAIN: Record<TileType, readonly [number, number, number]> = {
  [TileType.Water]: [45, 93, 109],
  [TileType.Sand]: [234, 207, 142],
  [TileType.Grass]: [148, 157, 85],
  [TileType.Rock]: [156, 142, 121],
  [TileType.Quarry]: [248, 234, 196],
  [TileType.IronOre]: [191, 76, 33],
};

/** Colours of what the minimap draws over the terrain. */
export const MINIMAP_MARKS = {
  building: '#e8c46a',
  soldier: '#5aa0ff',
  raider: '#ff4a3a',
  view: '#fff7d1',
  ink: '#21170d',
  forest: '#294f32',
  background: '#162f3b',
  /** Explored land nobody watches: laid over the terrain, as [red, green, blue, alpha]. */
  unwatched: [22, 24, 32, 105],
  /** The chart of unexplored land: paper over land and sea, and the pen. */
  paper: [190, 164, 118],
  paperSea: [164, 147, 114],
  pen: [70, 48, 28],
  homeArea: 'rgba(255, 215, 120, 0.85)',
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
