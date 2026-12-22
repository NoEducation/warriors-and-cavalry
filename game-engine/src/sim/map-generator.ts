// Deterministic world generator: an even plain on an island whose coastline wobbles with low-frequency noise, ridged
// mountains on the high ground, quarry ground at their feet, then forests.
import { evenGround } from './even-ground';
import { GameMap } from './game-map';
import type { HomeArea } from './home-area';
import { HomeAreaPicker } from './home-area-picker';
import type { MatchSetup } from './match-setup';
import { mountainLift } from './mountain-lift';
import { IRON_GROWTH_CONFIG, IRON_SITE_CONFIG } from './iron-sites';
import { QuarrySites } from './quarry-sites';
import { fbm2 } from './noise';
import { TileType } from './tiles';
import { TreePlacer } from './tree-placer';
import { WildlifePlacer } from './wildlife-placer';
import { World } from './world';

/** Generation tuning. Frozen so maps stay reproducible; tune by editing these values here. */
export const MAPGEN_CONFIG = Object.freeze({
  seaLevel: 0,
  /** Height range of the hill noise. */
  maxHeight: 10,
  /** Hill noise frequency per tile, and its octaves. */
  noiseScale: 1 / 32,
  octaves: 4,
  /** Base height added inland (scaled by the island shape), so hill noise rarely floods the interior. */
  coastLift: 3.5,
  /** Height subtracted everywhere; sets where the island shape meets the sea. */
  shoreDrop: 3.1,
  sandBand: 0.5,
  rockSlope: 0.45,
  rockAltitude: 5.6,
  /** Coastline wobble: noise cycles across the whole map, its octaves, and how far (in half-map units) it moves the coast. */
  coastFrequency: 4,
  coastOctaves: 3,
  coastWarp: 0.9,
  /** Along the map border, a zone 1/borderSteepness half-maps wide pushes the island shape down towards the sea. */
  borderSteepness: 8,
  /** Deepest the seabed goes below sea level; the forced water border sits at this depth too. */
  seabedDepth: 6,
  /** Seed offset for the coastline noise, so it differs from the terrain noise (which uses seed + octave). */
  coastSeedOffset: 0x5eed,
  /** Samples per axis when averaging the coastline noise. */
  wobbleSamples: 16,
});

export interface MapParams {
  readonly seed: number;
  readonly width: number;
  readonly height: number;
}

/** A generated map and the tiles its forests will cover: everything heavy about a world, as plain data. */
export interface MapLayout {
  readonly map: GameMap;
  /** Tree tiles, index ty * width + tx, ascending (see `TreePlacer.plan`). */
  readonly treeTiles: Uint32Array;
  /** The player slots' home areas, in slot order (see `HomeAreaPicker.pick`). */
  readonly homeAreas: readonly HomeArea[];
}

/** Per-map values shared by every corner height computation. */
interface IslandShape extends MapParams {
  readonly wobbleMean: number;
}

export class MapGenerator {
  private readonly treePlacer = new TreePlacer();
  private readonly quarrySites = new QuarrySites();
  private readonly ironSites = new QuarrySites(IRON_SITE_CONFIG, IRON_GROWTH_CONFIG);
  private readonly wildlifePlacer = new WildlifePlacer();
  private readonly homeAreaPicker = new HomeAreaPicker();

  /** Builds a new world (terrain, then trees) for `params`; the same params always give the same world. The seed is taken as unsigned 32-bit. */
  public generate(params: MapParams): World {
    return this.buildWorld(this.generateLayout(params));
  }

  /** Computes the terrain, home areas and forest plan for `params` without making a world. Pure; the slow part, safe in a worker. */
  public generateLayout(params: MapParams): MapLayout {
    const map = this.generateTerrain(params);
    const homeAreas = this.homeAreaPicker.pick(map);
    return { map, treeTiles: this.treePlacer.plan(map, map.seed, homeAreas), homeAreas };
  }

  /** Makes the world for `layout`: its map with the planned trees spawned. `buildWorld(generateLayout(p))` equals `generate(p)`. */
  public buildWorld(layout: MapLayout, setup: MatchSetup | null = null): World {
    const world = new World(layout.map, undefined, setup);
    this.treePlacer.spawnPlan(world, layout.treeTiles);
    this.wildlifePlacer.place(world, layout.homeAreas);
    return world;
  }

  private generateTerrain(params: MapParams): GameMap {
    const { width, height } = params;
    const seed = params.seed >>> 0;
    const stride = width + 1;
    const heights = new Float32Array(stride * (height + 1));
    const shape: IslandShape = { seed, width, height, wobbleMean: this.coastWobbleMean(seed) };
    for (let cy = 0; cy <= height; cy++) {
      for (let cx = 0; cx <= width; cx++) {
        heights[cy * stride + cx] = this.cornerHeight(shape, cx, cy);
      }
    }
    const classify = (tx: number, ty: number): TileType => {
      const i = ty * stride + tx;
      return this.classifyTile([heights[i], heights[i + 1], heights[i + stride], heights[i + stride + 1]]);
    };
    const sites = this.quarrySites.carve({ heights, width, height }, seed, classify);
    const ironSites = this.ironSites.carve({ heights, width, height }, seed, classify, sites);
    const tiles = new Uint8Array(width * height);
    for (let ty = 0; ty < height; ty++) {
      for (let tx = 0; tx < width; tx++) tiles[ty * width + tx] = classify(tx, ty);
    }
    this.quarrySites.mark(tiles, sites);
    this.ironSites.mark(tiles, ironSites);
    return new GameMap(width, height, seed, heights, tiles);
  }

  /** Mean of the coastline noise over the map, so the wobble moves the coast in and out without changing island size much. */
  private coastWobbleMean(seed: number): number {
    const c = MAPGEN_CONFIG;
    let sum = 0;
    for (let j = 0; j < c.wobbleSamples; j++) {
      for (let i = 0; i < c.wobbleSamples; i++) {
        const u = (i + 0.5) / c.wobbleSamples;
        const v = (j + 0.5) / c.wobbleSamples;
        sum += fbm2(seed + c.coastSeedOffset, u * c.coastFrequency, v * c.coastFrequency, c.coastOctaves);
      }
    }
    return sum / (c.wobbleSamples * c.wobbleSamples);
  }

  private cornerHeight(shape: IslandShape, cx: number, cy: number): number {
    const c = MAPGEN_CONFIG;
    const { seed, width, height } = shape;
    const seabed = c.seaLevel - c.seabedDepth;
    // Corners of the outermost tiles stay under water, whatever the noise says, level with the seabed around them.
    if (cx <= 1 || cy <= 1 || cx >= width - 1 || cy >= height - 1) return seabed;
    const u = cx / width;
    const v = cy / height;
    const dx = Math.abs(u * 2 - 1);
    const dy = Math.abs(v * 2 - 1);
    // Round island whose radius wobbles with low-frequency noise (bays, peninsulas).
    const wobble = fbm2(seed + c.coastSeedOffset, u * c.coastFrequency, v * c.coastFrequency, c.coastOctaves);
    const radial = Math.sqrt(dx * dx + dy * dy) + c.coastWarp * 2 * (wobble - shape.wobbleMean);
    // Pushes the coast smoothly away from the map border instead of cutting it off in a straight line.
    const border = Math.max(0, 1 - (1 - Math.max(dx, dy)) * c.borderSteepness);
    const d = radial + border;
    const n = fbm2(seed, cx * c.noiseScale, cy * c.noiseScale, c.octaves);
    const s = 1 - d * d;
    // Far from the island the shape keeps falling; the seabed stops it.
    const hill = Math.max(seabed, (c.maxHeight * n + c.coastLift) * s - c.shoreDrop);
    return evenGround(hill) + mountainLift(seed, cx, cy, hill);
  }

  private classifyTile(corners: [number, number, number, number]): TileType {
    const c = MAPGEN_CONFIG;
    const avg = (corners[0] + corners[1] + corners[2] + corners[3]) / 4;
    const slope = Math.max(...corners) - Math.min(...corners);
    if (avg < c.seaLevel) return TileType.Water;
    if (avg < c.seaLevel + c.sandBand) return TileType.Sand;
    if (slope > c.rockSlope || avg > c.rockAltitude) return TileType.Rock;
    return TileType.Grass;
  }
}

