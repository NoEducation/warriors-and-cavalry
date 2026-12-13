import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DepositRocks } from '../src/render/deposit-rocks';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';

const SIZE = 24;

/** A flat grass world with a 6 x 6 block of iron ore at (2, 2) and of quarry ground at (14, 14). */
function mineWorld(): World {
  const heights = new Float32Array((SIZE + 1) * (SIZE + 1));
  const tiles = new Uint8Array(SIZE * SIZE).fill(TileType.Grass);
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 6; x++) {
      tiles[(2 + y) * SIZE + 2 + x] = TileType.IronOre;
      tiles[(14 + y) * SIZE + 14 + x] = TileType.Quarry;
    }
  }
  return new World(new GameMap(SIZE, SIZE, 7, heights, tiles));
}

function mesh(layer: DepositRocks, name: string): THREE.InstancedMesh {
  const found = layer.object.getObjectByName(name);
  if (!(found instanceof THREE.InstancedMesh)) throw new Error(`no ${name}`);
  return found;
}

/** The tiles the drawn rocks of `rocks` stand on, as "tx,ty". */
function rockTiles(rocks: THREE.InstancedMesh): string[] {
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const tiles: string[] = [];
  for (let i = 0; i < rocks.count; i++) {
    rocks.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    tiles.push(`${Math.floor(p.x)},${Math.floor(p.z)}`);
  }
  return tiles;
}

describe('DepositRocks', () => {
  it('puts stone rocks on quarry ground and ore rocks on iron ore only', () => {
    const layer = new DepositRocks(mineWorld());
    const ore = rockTiles(mesh(layer, 'iron-ore-rocks'));
    const stone = rockTiles(mesh(layer, 'quarry-rocks'));
    expect(ore.length).toBeGreaterThan(5);
    expect(stone.length).toBeGreaterThan(5);
    for (const tile of ore) {
      const [x, y] = tile.split(',').map(Number);
      expect(x >= 2 && x < 8 && y >= 2 && y < 8, tile).toBe(true);
    }
    for (const tile of stone) {
      const [x, y] = tile.split(',').map(Number);
      expect(x >= 14 && x < 20 && y >= 14 && y < 20, tile).toBe(true);
    }
    layer.dispose();
  });

  it('hides the rocks under a building and shows them again when it goes', () => {
    const world = mineWorld();
    const layer = new DepositRocks(world);
    const before = mesh(layer, 'iron-ore-rocks').count;
    const placed = world.apply({ type: 'placeBuilding', kind: ObjectKind.IronMine, tx: 3, ty: 3 });
    if (!placed.ok) throw new Error(`placement failed: ${placed.reason}`);
    layer.update(world);
    const under = rockTiles(mesh(layer, 'iron-ore-rocks')).filter((t) => ['3,3', '4,3', '3,4', '4,4'].includes(t));
    expect(under).toHaveLength(0);
    expect(mesh(layer, 'iron-ore-rocks').count).toBeLessThanOrEqual(before);

    world.apply({ type: 'demolish', objectId: placed.object.id });
    layer.update(world);
    expect(mesh(layer, 'iron-ore-rocks').count).toBe(before);
    layer.dispose();
  });
});
