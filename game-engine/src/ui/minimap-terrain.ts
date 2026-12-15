// A cached relief map with one pixel per tile. Only changed forest tiles need repainting.
import type { GameMap } from '../sim/game-map';
import { ObjectKind } from '../sim/object-kind';
import { TileType } from '../sim/tiles';
import type { World } from '../sim/world';
import { MINIMAP_MARKS, MINIMAP_TERRAIN } from './minimap-colors';

/** Paint elevation and north-west light into the base chart, leaving tree cover for the live layer. */
export function paintRelief(map: GameMap, pixels: Uint8ClampedArray): void {
  const { width, height, heights, tiles } = map;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      const tile = tiles[index] as TileType;
      const elevation = map.tileHeight(x, y);
      const corner = y * (width + 1) + x;
      const slope = heights[corner + width + 2] - heights[corner];
      const light = Math.max(-.36, Math.min(.36, slope * .38));
      const [r, g, b] = MINIMAP_TERRAIN[tile];
      const i = index * 4;
      if (tile === TileType.Water) {
        const depth = Math.max(0, Math.min(1, -elevation / 6));
        const shoal = Math.max(0, 1 - depth * 5);
        pixels[i] = r - depth * 21 + shoal * 54;
        pixels[i + 1] = g - depth * 40 + shoal * 61;
        pixels[i + 2] = b - depth * 36 + shoal * 40;
      } else {
        const shade = .91 + Math.min(.2, elevation * .022) + light;
        pixels[i] = r * shade;
        pixels[i + 1] = g * shade;
        pixels[i + 2] = b * shade;
      }
      pixels[i + 3] = 255;
    }
  }
}

export class MinimapTerrain {
  public readonly image = document.createElement('canvas');
  private readonly unsubscribe: () => void;

  /** Cache the land and sea once, then update the tree cover as the forest changes. */
  public constructor(world: World) {
    const { width, height } = world.map;
    this.image.width = width;
    this.image.height = height;
    const context = this.image.getContext('2d');
    if (!context) {
      this.unsubscribe = () => {};
      return;
    }
    const ground = context.createImageData(width, height);
    paintRelief(world.map, ground.data);
    context.putImageData(ground, 0, 0);
    context.fillStyle = MINIMAP_MARKS.forest;
    for (const object of world.objects()) {
      if (object.kind === ObjectKind.Tree) context.fillRect(object.tx, object.ty, 1, 1);
    }
    this.unsubscribe = world.onChange(({ type, object }) => {
      if (object.kind !== ObjectKind.Tree) return;
      const { tx, ty } = object;
      if (type === 'removed') context.putImageData(ground, 0, 0, tx, ty, 1, 1);
      if (type === 'added') context.fillRect(tx, ty, 1, 1);
    });
  }

  /** Stop following changes before showing a replacement map. */
  public dispose(): void {
    this.unsubscribe();
  }
}
