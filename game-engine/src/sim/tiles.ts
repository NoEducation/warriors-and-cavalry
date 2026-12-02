// Terrain tile types. Values are stored directly in GameMap.tiles (Uint8Array).

/**
 * Quarry is quarry ground: the flat shelves at the foot of mountains where (only) quarries may stand. IronOre is the
 * same kind of shelf, smaller and rarer, where (only) iron mines may stand.
 */
export const TileType = { Water: 0, Sand: 1, Grass: 2, Rock: 3, Quarry: 4, IronOre: 5 } as const;
export type TileType = (typeof TileType)[keyof typeof TileType];

export const TILE_NAMES: Record<TileType, string> = {
  [TileType.Water]: 'Water',
  [TileType.Sand]: 'Sand',
  [TileType.Grass]: 'Grass',
  [TileType.Rock]: 'Rock',
  [TileType.Quarry]: 'Quarry ground',
  [TileType.IronOre]: 'Iron ore',
};
