import { afterEach, expect, it, vi } from 'vitest';
import { Economy } from '../src/sim/economy';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { resources } from '../src/sim/resource-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';
import { MinimapTerrain, paintRelief } from '../src/ui/minimap-terrain';

afterEach(() => vi.unstubAllGlobals());

it('lightens the shallows and distinguishes opposite slopes at the same elevation', () => {
  const tiles = Uint8Array.of(TileType.Water, TileType.Water, TileType.Grass, TileType.Grass);
  const corners = [-6, -6, 4, 5, 4];
  const map = new GameMap(4, 1, 1, Float32Array.from([...corners, ...corners]), tiles);
  const pixels = new Uint8ClampedArray(16);
  paintRelief(map, pixels);
  expect(pixels[5]).toBeGreaterThan(pixels[1]);
  expect(pixels[9]).toBeGreaterThan(pixels[13]);
  expect(pixels[15]).toBe(255);
});

it('restores the ground when a tree falls and detaches when the map is replaced', () => {
  const data = new Uint8ClampedArray(32 * 32 * 4);
  const context = { createImageData: () => ({ data }), putImageData: vi.fn(), fillRect: vi.fn() };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
  const tiles = new Uint8Array(32 * 32).fill(TileType.Grass);
  const map = new GameMap(32, 32, 1, new Float32Array(33 * 33), tiles);
  const world = new World(map, new Economy(resources(100, 40, 5)));
  world.spawn(ObjectKind.Tree, 24, 7);
  const terrain = new MinimapTerrain(world);
  expect(context.fillRect).toHaveBeenCalledWith(24, 7, 1, 1);
  for (const [kind, tx, ty] of [
    [ObjectKind.Keep, 2, 2],
    [ObjectKind.Stockpile, 10, 12],
    [ObjectKind.WoodcutterHut, 20, 6],
  ] as const) {
    expect(world.apply({ type: 'placeBuilding', kind, tx, ty }).ok).toBe(true);
  }
  for (let i = 0; i < 8000 && world.objectAt(24, 7)?.kind === ObjectKind.Tree; i++) world.tick();
  expect(context.putImageData).toHaveBeenLastCalledWith({ data }, 0, 0, 24, 7, 1, 1);
  terrain.dispose();
  world.spawn(ObjectKind.Tree, 2, 30);
  expect(context.fillRect).toHaveBeenCalledTimes(1);
});
