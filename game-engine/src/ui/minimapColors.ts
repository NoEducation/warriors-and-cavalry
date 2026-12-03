// The minimap's colours. They are drawn from code on a canvas, so they live here rather than in colors.css.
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
} as const;
