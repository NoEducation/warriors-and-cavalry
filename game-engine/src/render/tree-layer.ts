// Every tree of a world: one instanced mesh per species and square region, so three.js can skip regions out of view.
// A chopped tree is drawn smaller per round taken; a felled tree tips over and is hidden; trees are never added after the world is generated.
import * as THREE from 'three';
import { TICKS_PER_SECOND } from '../sim/game-time';
import type { World } from '../sim/world';
import { FallingTrees } from './falling-trees';
import type { TreeSlot } from './tree-shadow-layer';
import { collectTreeBatches, type TreeBatch } from './tree-batches';
import { TreeFade } from './tree-fade';
import { type TreeDetail, TreeGeometryFactory } from './tree-geometry-factory';
import { createTreeMaterial } from './tree-material';
import { TreeStages } from './tree-stages';
import { ALL_TREE_SPECIES, type TreeSpecies } from './tree-species';
import { WorldChangeQueue } from './world-change-queue';
import type { WorldLayer } from './world-layer';

/** Tree drawing tuning. */
export const TREE_LAYER_CONFIG = Object.freeze({
  /** Tiles per region side. Each region gets its own meshes and bounding spheres for frustum culling. */
  regionSize: 64,
  /** Trees are sunk into the ground so trunks do not float on slopes. */
  sink: 0.05,
  /** Camera distance up to which trees are drawn in full detail. */
  nearDistance: 36,
});
/** The wind repeats after this many seconds; every gust fits it a whole number of times. */
const WIND_LOOP = 20 * Math.PI;

export class TreeLayer implements WorldLayer {
  /** Add this to the scene; contains one instanced mesh per species and region that has trees. */
  public readonly object = new THREE.Group();
  private readonly geometries = new Map<TreeSpecies, Readonly<Record<TreeDetail, THREE.BufferGeometry>>>();
  /** How thin each tree is; `WorldView` clears the view of soldiers with it. */
  public readonly fade: TreeFade;
  private readonly wind = { value: 0 };
  // Vertex colours carry trunk and crown colours; three.js multiplies them by the per-instance tint (setColorAt).
  private readonly material: THREE.MeshLambertMaterial;
  private readonly meshes: { readonly mesh: THREE.InstancedMesh; readonly species: TreeSpecies }[] = [];
  private detail: TreeDetail = 'near';
  /** Where each tree is drawn, by tree id. */
  private readonly slots = new Map<number, TreeSlot>();
  private readonly stages = new TreeStages(false);
  private readonly falling = new FallingTrees();
  private readonly changes: WorldChangeQueue;
  private readonly chopper = new THREE.Vector3();

  /**
   * Builds the meshes for every tree currently in `world` and follows its felled trees from then on. Reads the world
   * only; call again for a new world.
   */
  public constructor(world: World) {
    this.changes = new WorldChangeQueue(world);
    this.fade = new TreeFade(world);
    this.material = createTreeMaterial(this.wind, this.fade);
    const batches = collectTreeBatches(world, TREE_LAYER_CONFIG.regionSize, TREE_LAYER_CONFIG.sink);
    if (batches.length === 0) return;
    const factory = new TreeGeometryFactory();
    for (const species of ALL_TREE_SPECIES) {
      if (batches.some((b) => b.species === species)) {
        this.geometries.set(species, { near: factory.create(species, 'near'), far: factory.create(species, 'far') });
      }
    }
    for (const batch of batches) this.meshes.push({ mesh: this.createMesh(batch), species: batch.species });
    this.object.add(...this.meshes.map(({ mesh }) => mesh));
  }

  /** Says that the camera looks from `distance` away: close trees are drawn in full detail. Call when it may have moved. */
  public look(distance: number): void {
    const detail: TreeDetail = distance <= TREE_LAYER_CONFIG.nearDistance ? 'near' : 'far';
    if (detail === this.detail) return;
    this.detail = detail;
    for (const { mesh, species } of this.meshes) mesh.geometry = this.geometries.get(species)![detail];
  }

  /**
   * Moves the wind on, shrinks each tree chopped in `world` since the last call, starts the fall of each one removed (away from the
   * nearest peasant, its woodcutter) and poses the falling ones for the current game time. Call once per frame.
   */
  public update(world: World, tickFraction: number): void {
    const time = (world.tickCount + tickFraction) / TICKS_PER_SECOND;
    this.wind.value = time % WIND_LOOP;
    this.changes.drain((change) => {
      const slot = change.type === 'added' ? undefined : this.slots.get(change.object.id);
      if (!slot) return;
      if (change.type === 'chopped') {
        this.stages.chopped(world, change.object.id, slot);
        return;
      }
      this.stages.forget(change.object.id);
      this.slots.delete(change.object.id);
      const base = new THREE.Matrix4();
      slot.mesh.getMatrixAt(slot.index, base);
      this.falling.start(slot.mesh, slot.index, base, this.nearestPeasant(world, change.object.tx, change.object.ty), time);
    });
    this.falling.update(time);
  }

  /** Stops following the world, removes the meshes and frees the geometries, the material and the buffers. Once. */
  public dispose(): void {
    this.changes.dispose();
    this.falling.clear();
    this.slots.clear();
    this.stages.clear();
    this.object.clear();
    for (const { mesh } of this.meshes) mesh.dispose();
    for (const { near, far } of this.geometries.values()) {
      near.dispose();
      far.dispose();
    }
    this.material.dispose();
    this.fade.dispose();
    this.meshes.length = 0;
    this.geometries.clear();
  }

  private createMesh(batch: TreeBatch): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.geometries.get(batch.species)!.near, this.material, batch.matrices.length);
    batch.matrices.forEach((matrix, i) => {
      this.slots.set(batch.ids[i], { mesh, index: i });
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, batch.tints[i]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    // Culling uses the sphere around this mesh's instances only; it must be computed after the matrices are set.
    mesh.computeBoundingSphere();
    return mesh;
  }

  /** Where the peasant nearest tile (tx, ty) stands (its woodcutter); the tile centre when there is none. */
  private nearestPeasant(world: World, tx: number, ty: number): THREE.Vector3 {
    let best = Infinity;
    this.chopper.set(tx + 0.5, 0, ty + 0.5);
    for (const p of world.peasants()) {
      const d = (p.tx - tx) ** 2 + (p.ty - ty) ** 2;
      if (d < best) {
        best = d;
        this.chopper.set(p.tx + 0.5, 0, p.ty + 0.5);
      }
    }
    return this.chopper;
  }
}
