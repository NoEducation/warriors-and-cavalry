// Gathers the trees of a world into batches, each drawn as one instanced mesh, with every tree's place and tint.
import * as THREE from 'three';
import { ObjectKind } from '../sim/object-kind';
import type { World } from '../sim/world';
import { treeAppearance, type TreeAppearance } from './tree-appearance';
import { ALL_TREE_SPECIES, TREE_SPECIES, type TreeSpecies } from './tree-species';

/** The trees of one species in one region, as instance matrices and tints. */
export interface TreeBatch {
  readonly species: TreeSpecies;
  readonly ids: number[];
  readonly matrices: THREE.Matrix4[];
  readonly tints: THREE.Color[];
}

/**
 * Groups the trees by region and species, in row-major region order; a region is `regionSize`
 * tiles wide, and trees stand `sink` deep in the ground. Reads the world only; call once per world.
 */
export function collectTreeBatches(world: World, regionSize: number, sink: number): TreeBatch[] {
  const { map } = world;
  const regionsPerRow = Math.ceil(map.width / regionSize);
  const batches = new Map<number, TreeBatch>();
  for (const object of world.objects()) {
    if (object.kind !== ObjectKind.Tree) continue;
    const look = treeAppearance(map, object.tx, object.ty);
    const region =
      Math.floor(object.ty / regionSize) * regionsPerRow + Math.floor(object.tx / regionSize);
    const key = region * ALL_TREE_SPECIES.length + look.species;
    let batch = batches.get(key);
    if (!batch) {
      batch = { species: look.species, ids: [], matrices: [], tints: [] };
      batches.set(key, batch);
    }
    const ground = map.tileHeight(object.tx, object.ty) - sink;
    batch.ids.push(object.id);
    batch.matrices.push(treeMatrix(look, object.tx + 0.5 + look.offsetX, ground, object.ty + 0.5 + look.offsetZ));
    batch.tints.push(tintOf(look));
  }
  return [...batches.entries()].sort((a, b) => a[0] - b[0]).map(([, batch]) => batch);
}

/** Places a tree's base at (x, y, z): scaled, turned about its own axis, then leant. */
function treeMatrix(look: TreeAppearance, x: number, y: number, z: number): THREE.Matrix4 {
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), look.rotation);
  const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(look.leanX, 0, look.leanZ));
  const scale = new THREE.Vector3(look.widthScale, look.heightScale, look.widthScale);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), lean.multiply(turn), scale);
}

/** The colour a tree's own colours are multiplied by: its brightness, turned towards red or green. */
function tintOf({ species, tint, warmth }: TreeAppearance): THREE.Color {
  const swing = warmth * TREE_SPECIES[species].hueSwing;
  return new THREE.Color().setRGB(tint * (1 + 0.35 * swing), tint * (1 - swing), tint);
}
