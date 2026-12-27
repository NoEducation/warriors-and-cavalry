// Soft dark discs on the ground under every tree, offset away from the sun, so trees sit on the terrain instead of
// floating. One instanced mesh per tree layer region, so three.js can skip regions out of view.
import * as THREE from 'three';
import type { GameMap } from '../sim/game-map';
import { ObjectKind } from '../sim/object-kind';
import type { World } from '../sim/world';
import fragmentBody from './shaders/tree-shadow/fragment-body.glsl';
import fragmentHead from './shaders/tree-shadow/fragment-head.glsl';
import vertexBody from './shaders/tree-shadow/vertex-body.glsl';
import vertexHead from './shaders/tree-shadow/vertex-head.glsl';
import { treeAppearance, type TreeAppearance } from './tree-appearance';
import type { TreeFade } from './tree-fade';
import { TREE_LAYER_CONFIG } from './tree-layer';
import { TREE_SPECIES } from './tree-species';
import { TreeStages } from './tree-stages';
import { WorldChangeQueue } from './world-change-queue';
import type { WorldLayer } from './world-layer';

/** Shadow tuning in world units. Tune by editing these values. */
export const TREE_SHADOW_CONFIG = Object.freeze({
  /** Disc radius as a multiple of the tree's crown radius. */
  radiusScale: 1.12,
  /** Ground offset per unit of tree height, pointing away from the sun (which shines from -x, -z). */
  offsetX: 0.18,
  offsetZ: 0.08,
  /** Height of the disc above the ground, against z-fighting. */
  lift: 0.03,
  opacity: 0.3,
  color: 0x0c0a06,
  segments: 11,
});

const UP = new THREE.Vector3(0, 1, 0);
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** Where one tree (or its shadow) is drawn: an instance of a region mesh. */
export interface TreeSlot {
  readonly mesh: THREE.InstancedMesh;
  readonly index: number;
}

export class TreeShadowLayer implements WorldLayer {
  /** Add this to the scene; holds one instanced shadow mesh per region that has trees. */
  public readonly object = new THREE.Group();
  private readonly geometry = new THREE.CircleGeometry(1, TREE_SHADOW_CONFIG.segments).rotateX(-Math.PI / 2);
  private readonly material = new THREE.MeshBasicMaterial({
    color: TREE_SHADOW_CONFIG.color,
    transparent: true,
    opacity: TREE_SHADOW_CONFIG.opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  private readonly meshes: THREE.InstancedMesh[] = [];
  /** Where each tree's shadow is drawn, by tree id. */
  private readonly slots = new Map<number, TreeSlot>();
  private readonly stages = new TreeStages(true);
  private readonly changes: WorldChangeQueue;

  /**
   * Builds a shadow for every tree currently in `world` and drops the shadows of trees felled from then on. Reads
   * the world only; call again for a new world. They lift where the trees of `fade` are thin.
   */
  public constructor(world: World, fade: TreeFade) {
    this.material.onBeforeCompile = (shader): void => {
      shader.uniforms.treeFade = { value: fade.texture };
      shader.vertexShader = vertexHead + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n${vertexBody}`);
      shader.fragmentShader = fragmentHead + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${fragmentBody}`);
    };
    this.changes = new WorldChangeQueue(world);
    const { map } = world;
    const regionsPerRow = Math.ceil(map.width / TREE_LAYER_CONFIG.regionSize);
    const regions = new Map<number, { ids: number[]; matrices: THREE.Matrix4[] }>();
    for (const object of world.objects()) {
      if (object.kind !== ObjectKind.Tree) continue;
      const look = treeAppearance(map, object.tx, object.ty);
      const region =
        Math.floor(object.ty / TREE_LAYER_CONFIG.regionSize) * regionsPerRow + Math.floor(object.tx / TREE_LAYER_CONFIG.regionSize);
      let batch = regions.get(region);
      if (!batch) {
        batch = { ids: [], matrices: [] };
        regions.set(region, batch);
      }
      batch.ids.push(object.id);
      batch.matrices.push(this.matrixFor(map, look, object.tx, object.ty));
    }
    for (const [, batch] of [...regions.entries()].sort((a, b) => a[0] - b[0])) {
      const mesh = this.createMesh(batch.matrices);
      batch.ids.forEach((id, index) => this.slots.set(id, { mesh, index }));
      this.meshes.push(mesh);
    }
    if (this.meshes.length > 0) this.object.add(...this.meshes);
  }

  /**
   * Shrinks the shadow of each tree chopped in `world` since the last call and hides that of each tree removed. Call
   * once per frame.
   */
  public update(world: World): void {
    this.changes.drain((change) => {
      const slot = change.type === 'added' ? undefined : this.slots.get(change.object.id);
      if (!slot) return;
      if (change.type === 'chopped') {
        this.stages.chopped(world, change.object.id, slot);
        return;
      }
      this.stages.forget(change.object.id);
      this.slots.delete(change.object.id);
      slot.mesh.setMatrixAt(slot.index, HIDDEN);
      slot.mesh.instanceMatrix.needsUpdate = true;
    });
  }

  /** Stops following the world, removes the meshes and frees the geometry, the material and the buffers. Once. */
  public dispose(): void {
    this.changes.dispose();
    this.slots.clear();
    this.stages.clear();
    this.object.clear();
    for (const mesh of this.meshes) mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
    this.meshes.length = 0;
  }

  /** The disc of the tree `look` on tile (tx, ty): lying on the slope, shifted away from the sun by the tree's height. */
  private matrixFor(map: GameMap, look: TreeAppearance, tx: number, ty: number): THREE.Matrix4 {
    const c = TREE_SHADOW_CONFIG;
    const species = TREE_SPECIES[look.species];
    const height = species.height * look.heightScale;
    const h00 = map.heightAt(tx, ty);
    const h10 = map.heightAt(tx + 1, ty);
    const h01 = map.heightAt(tx, ty + 1);
    const h11 = map.heightAt(tx + 1, ty + 1);
    const slopeX = (h10 - h00 + (h11 - h01)) / 2;
    const slopeZ = (h01 - h00 + (h11 - h10)) / 2;
    const normal = new THREE.Vector3(-slopeX, 1, -slopeZ).normalize();
    const dx = look.offsetX + c.offsetX * height;
    const dz = look.offsetZ + c.offsetZ * height;
    const ground = map.tileHeight(tx, ty) + slopeX * dx + slopeZ * dz;
    const position = new THREE.Vector3(tx + 0.5 + dx, ground, ty + 0.5 + dz).addScaledVector(normal, c.lift);
    const tilt = new THREE.Quaternion().setFromUnitVectors(UP, normal);
    const size = species.crownRadius * look.widthScale * c.radiusScale;
    return new THREE.Matrix4().compose(position, tilt, new THREE.Vector3(size, 1, size));
  }

  private createMesh(matrices: readonly THREE.Matrix4[]): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    // Culling uses the sphere around this mesh's instances only; it must be computed after the matrices are set.
    mesh.computeBoundingSphere();
    return mesh;
  }
}
