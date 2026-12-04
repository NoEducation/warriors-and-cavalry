import { describe, expect, it } from 'vitest';
import { GameMap } from '../src/sim/game-map';
import { MapGenerator } from '../src/sim/map-generator';
import { ObjectKind } from '../src/sim/object-kind';
import { tileInAnyCore } from '../src/sim/home-area';
import { HomeAreaPicker } from '../src/sim/home-area-picker';
import { TreePlacer } from '../src/sim/tree-placer';
import { worldChecksum } from '../src/sim/world-checksum';

const generator = new MapGenerator();
const params = { seed: 7, width: 96, height: 96 };

describe('MapGenerator layout', () => {
  it('builds the same world from a layout as generate does', () => {
    const fromLayout = generator.buildWorld(generator.generateLayout(params));
    expect(worldChecksum(fromLayout)).toBe(worldChecksum(generator.generate(params)));
  });

  it('builds the same world from a layout whose arrays were copied, as after crossing to another thread', () => {
    const { map, treeTiles, homeAreas } = generator.generateLayout(params);
    const copy = new GameMap(map.width, map.height, map.seed, map.heights.slice(), map.tiles.slice());
    const world = generator.buildWorld({ map: copy, treeTiles: treeTiles.slice(), homeAreas: structuredClone(homeAreas) });
    expect(worldChecksum(world)).toBe(worldChecksum(generator.generate(params)));
  });

  it('plans one tree per planned tile, in ascending tile order', () => {
    const { map, treeTiles, homeAreas } = generator.generateLayout(params);
    expect(treeTiles.length).toBeGreaterThan(0);
    for (let i = 1; i < treeTiles.length; i++) expect(treeTiles[i]).toBeGreaterThan(treeTiles[i - 1]);
    const world = generator.buildWorld({ map, treeTiles, homeAreas });
    const trees = Array.from(world.objects()).filter((o) => o.kind === ObjectKind.Tree);
    expect(trees.map((t) => t.ty * map.width + t.tx)).toEqual(Array.from(treeTiles));
  });

  it('plans the trees place spawns', () => {
    const { map, homeAreas } = generator.generateLayout(params);
    expect(new TreePlacer().plan(map, map.seed, homeAreas)).toEqual(generator.generateLayout(params).treeTiles);
  });
});

describe('MapGenerator home areas', () => {
  for (const seed of [1, 2, 3]) {
    it(`seed ${seed} at 512 x 512: picks the areas and keeps their cores free of trees and animals`, () => {
      const p = { seed, width: 512, height: 512 };
      const layout = generator.generateLayout(p);
      expect(layout.homeAreas).toEqual(new HomeAreaPicker().pick(layout.map));
      expect(layout.homeAreas.length).toBeGreaterThan(0);
      const world = generator.buildWorld(layout);
      for (const object of world.objects()) {
        if (object.kind === ObjectKind.Tree) expect(tileInAnyCore(layout.homeAreas, object.tx, object.ty)).toBe(false);
      }
      for (const animal of world.animals()) expect(tileInAnyCore(layout.homeAreas, animal.tx, animal.ty)).toBe(false);
    });
  }
});
