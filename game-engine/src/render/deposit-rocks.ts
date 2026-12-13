// Rocks scattered over mine ground, so quarry ground and iron ore are easy to spot among grass, trees and beach: pale
// limestone boulders on quarry ground, dark ironstone lumps with rust on iron ore. Tiles under a building show none.
import * as THREE from 'three';
import { Footprint } from '../sim/footprint';
import type { GameMap } from '../sim/game-map';
import { ObjectKind } from '../sim/object-kind';
import { hash2 } from '../sim/rng';
import { TileType } from '../sim/tiles';
import type { World } from '../sim/world';
import { type RockLook, rockGeometry } from './deposit-rock-geometry';
import { disposeObject } from './dispose-object';
import { groundAt } from './ground-height-at';
import { WorldChangeQueue } from './world-change-queue';
import type { WorldLayer } from './world-layer';

/** One kind of deposit rock: its look, the share of tiles that get one, and its size range in tiles. */
interface DepositRockKind {
  readonly look: RockLook;
  readonly share: number;
  readonly size: readonly [number, number];
}

/** Deposit rock tuning, in tiles and sRGB hex colours. Tune by editing these values. */
export const DEPOSIT_ROCK_CONFIG = Object.freeze({
  stone: {
    look: { color: 0xb9b2a2, accent: 0x8d877b, accentShare: 0.35, squash: 0.7, roughness: 0.3, salt: 0x5701 },
    share: 0.5,
    size: [0.14, 0.3],
  } satisfies DepositRockKind,
  ore: {
    look: { color: 0x4a3c36, accent: 0xb85a2a, accentShare: 0.55, squash: 0.8, roughness: 0.35, salt: 0x1203 },
    share: 0.5,
    size: [0.15, 0.28],
  } satisfies DepositRockKind,
  /** How far a rock sinks into the ground, relative to its size, so it never floats on a slope. */
  sink: 0.15,
  salt: 0x6d0c,
});

/** One rock: the tile it lies on and its matrix. */
interface PlacedRock {
  readonly tile: number;
  readonly matrix: THREE.Matrix4;
}

export class DepositRocks implements WorldLayer {
  /** Add this to the scene; holds one instanced mesh per kind of rock. */
  public readonly object = new THREE.Group();
  private readonly changes: WorldChangeQueue;
  private readonly stone: PlacedRock[] = [];
  private readonly ore: PlacedRock[] = [];
  private readonly stoneMesh: THREE.InstancedMesh;
  private readonly oreMesh: THREE.InstancedMesh;

  /** Scatters rocks over the mine ground of `world`'s map and hides those under buildings, from now until `dispose`. */
  public constructor(world: World) {
    const c = DEPOSIT_ROCK_CONFIG;
    const { map } = world;
    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        const type = map.tileAt(tx, ty);
        if (type === TileType.Quarry) this.place(map, tx, ty, c.stone, this.stone);
        else if (type === TileType.IronOre) this.place(map, tx, ty, c.ore, this.ore);
      }
    }
    this.stoneMesh = this.createMesh(c.stone.look, this.stone.length, 'quarry-rocks');
    this.oreMesh = this.createMesh(c.ore.look, this.ore.length, 'iron-ore-rocks');
    this.changes = new WorldChangeQueue(world);
    this.refill(world);
  }

  /** Shows again the rocks of tiles freed by a building and hides those a new building covers. Call once per frame. */
  public update(world: World): void {
    let changed = false;
    this.changes.drain((change) => {
      if (change.type === 'added' || change.type === 'removed') changed ||= covers(change.object.kind);
    });
    if (changed) this.refill(world);
  }

  /** Stops following the world and frees the meshes. Call once. */
  public dispose(): void {
    this.changes.dispose();
    disposeObject(this.object);
    this.object.clear();
  }

  /** Adds a rock on tile (tx, ty) for a `kind.share` of tiles, placed, turned and sized by the tile's hashes. */
  private place(map: GameMap, tx: number, ty: number, kind: DepositRockKind, into: PlacedRock[]): void {
    const seed = (map.seed ^ DEPOSIT_ROCK_CONFIG.salt) | 0;
    const roll = (n: number): number => hash2(seed + n, tx, ty);
    if (roll(0) >= kind.share) return;
    const size = kind.size[0] + (kind.size[1] - kind.size[0]) * roll(1);
    const x = tx + 0.25 + 0.5 * roll(2);
    const z = ty + 0.25 + 0.5 * roll(3);
    const y = groundAt(map, x, z) - DEPOSIT_ROCK_CONFIG.sink * size;
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll(4) * Math.PI * 2),
      new THREE.Vector3(size * (0.8 + 0.4 * roll(5)), size, size * (0.8 + 0.4 * roll(6))),
    );
    into.push({ tile: ty * map.width + tx, matrix });
  }

  /** Writes the matrices of the rocks no building covers into both meshes. */
  private refill(world: World): void {
    const covered = new Set<number>();
    for (const object of world.objects()) {
      if (!covers(object.kind)) continue;
      for (const { tx, ty } of Footprint.of(object.kind, object.tx, object.ty).tiles()) covered.add(ty * world.map.width + tx);
    }
    this.fill(this.stoneMesh, this.stone, covered);
    this.fill(this.oreMesh, this.ore, covered);
  }

  private fill(mesh: THREE.InstancedMesh, rocks: readonly PlacedRock[], covered: ReadonlySet<number>): void {
    let count = 0;
    for (const rock of rocks) if (!covered.has(rock.tile)) mesh.setMatrixAt(count++, rock.matrix);
    mesh.count = count;
    mesh.visible = count > 0;
    mesh.instanceMatrix.needsUpdate = true;
  }

  private createMesh(look: RockLook, capacity: number, name: string): THREE.InstancedMesh {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const mesh = new THREE.InstancedMesh(rockGeometry(look), material, Math.max(1, capacity));
    mesh.name = name;
    mesh.count = 0;
    // Rocks are spread over the whole map; one bounding sphere for all of them would not cull anything anyway.
    mesh.frustumCulled = false;
    this.object.add(mesh);
    return mesh;
  }
}

/** True for objects that stand on the ground and hide the rocks under them: anything but trees and stumps. */
function covers(kind: ObjectKind): boolean {
  return kind !== ObjectKind.Tree && kind !== ObjectKind.Stump;
}
