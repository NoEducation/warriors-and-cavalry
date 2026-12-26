// The shapes of the trees: one geometry per species and level of detail, put together by TreeMeshBuilder.
import * as THREE from 'three';
import { type Clump, TreeMeshBuilder } from './tree-mesh-builder';
import { TREE_SPECIES, TreeSpecies } from './tree-species';

/** `near` for views close enough to see leaves, `far` for the many small trees of a wide view. */
export type TreeDetail = 'near' | 'far';

/** Tiers of a pine, and boughs in each. */
const PINE_TIERS = Object.freeze({ near: { tiers: 8, tips: 9 }, far: { tiers: 5, tips: 5 } });

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const clump = (x: number, y: number, z: number, radius: number, squash = 0.8): Clump => ({ at: v(x, y, z), radius, squash });

/** Crowns, largest clump first; a far tree has only the first few. */
const OAK_CROWN: readonly Clump[] = [
  clump(0.05, 2.2, 0, 0.62), clump(0.6, 1.78, 0.16, 0.52), clump(-0.5, 1.88, 0.32, 0.54), clump(-0.12, 1.8, -0.6, 0.52),
  clump(0.2, 1.62, 0.66, 0.42), clump(-0.68, 1.55, -0.2, 0.38), clump(0.5, 1.6, -0.5, 0.4),
];
const BIRCH_CROWN: readonly Clump[] = [
  clump(0.02, 2.4, 0, 0.42, 1.2), clump(0.27, 1.85, 0.12, 0.36, 1), clump(-0.24, 2.0, -0.18, 0.36, 1), clump(0.05, 2.95, 0.03, 0.26, 1.35),
  clump(-0.12, 1.6, 0.26, 0.28, 1), clump(0.16, 2.25, -0.27, 0.27, 1.1),
];

export class TreeGeometryFactory {
  /**
   * Builds the shape of `species` at scale 1: base at y = 0, as tall as the species' base height, with `position`,
   * `normal`, `color` and `foliage` attributes (see `TreeMeshBuilder.build`). The caller owns and disposes the result.
   */
  public create(species: TreeSpecies, detail: TreeDetail = 'near'): THREE.BufferGeometry {
    const geometry = this.shape(species, detail === 'near');
    // Normalise to the exact base height, so the shapes below only need to be right in proportion.
    geometry.computeBoundingBox();
    const position = geometry.getAttribute('position');
    const stretch = TREE_SPECIES[species].height / geometry.boundingBox!.max.y;
    for (let i = 0; i < position.count; i++) position.setY(i, position.getY(i) * stretch);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  private shape(species: TreeSpecies, near: boolean): THREE.BufferGeometry {
    switch (species) {
      case TreeSpecies.Pine:
        return this.pine(near);
      case TreeSpecies.Oak:
        return this.oak(near);
      case TreeSpecies.Birch:
        return this.birch(near);
      case TreeSpecies.Dead:
        return this.dead(near);
    }
  }

  private pine(near: boolean): THREE.BufferGeometry {
    const { height, crownRadius, trunkColor, crownColor } = TREE_SPECIES[TreeSpecies.Pine];
    const tree = new TreeMeshBuilder(height, v(0, height / 2, 0), 0x51a3);
    tree.limb(v(0, 0, 0), v(0, 1.1, 0), [0.16, 0.1], near ? 6 : 4, trunkColor);
    const { tiers, tips } = PINE_TIERS[near ? 'near' : 'far'];
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1);
      const rim = 0.55 + (height - 1.1) * t;
      const reach = crownRadius * (1 - 0.8 * t) * (i === 0 ? 0.92 : 1);
      tree.boughs(rim + (near ? 0.72 : 1) * (1 - 0.3 * t), rim, reach, Math.max(4, Math.round(tips * (1 - 0.45 * t))), crownColor);
    }
    return tree.build();
  }

  private oak(near: boolean): THREE.BufferGeometry {
    const { height, trunkColor, crownColor } = TREE_SPECIES[TreeSpecies.Oak];
    const tree = new TreeMeshBuilder(height, v(0, 1.75, 0), 0x7c19);
    tree.limb(v(0, 0, 0), v(0.03, 1.0, 0), [0.22, 0.13], near ? 7 : 4, trunkColor);
    if (near) {
      tree.limb(v(0, 0, 0), v(0.02, 0.22, 0), [0.32, 0.17], 7, trunkColor);
      for (const { at } of OAK_CROWN.slice(1)) tree.limb(v(0.02, 0.85, 0), at, [0.09, 0.04], 4, trunkColor);
    }
    return this.crown(tree, OAK_CROWN, near, 0.165, crownColor).build();
  }

  private birch(near: boolean): THREE.BufferGeometry {
    const { height, trunkColor, crownColor } = TREE_SPECIES[TreeSpecies.Birch];
    const tree = new TreeMeshBuilder(height, v(0, 2.1, 0), 0x2e6d);
    const joints = near ? 7 : 1;
    const at = (i: number): THREE.Vector3 => v(0.05 * Math.sin((i / joints) * 4), (2.2 * i) / joints, 0.04 * Math.sin((i / joints) * 6));
    const radius = (i: number): number => 0.1 - (0.06 * i) / joints;
    // Dark patches on the white bark: most joints of the trunk carry some.
    for (let i = 0; i < joints; i++) tree.limb(at(i), at(i + 1), [radius(i), radius(i + 1)], near ? 6 : 4, trunkColor, near ? 0.75 : 0.3);
    if (near) for (const { at: tip } of BIRCH_CROWN.slice(1, 3)) tree.limb(v(0, 1.35, 0), tip, [0.04, 0.02], 3, trunkColor, 0.4);
    return this.crown(tree, BIRCH_CROWN, near, 0.12, crownColor).build();
  }

  private dead(near: boolean): THREE.BufferGeometry {
    const { height, trunkColor, crownColor } = TREE_SPECIES[TreeSpecies.Dead];
    const tree = new TreeMeshBuilder(height, v(0, 1.5, 0), 0x3b05);
    tree.limb(v(0, 0, 0), v(0.06, 1.3, 0.03), [0.18, 0.1], near ? 6 : 4, trunkColor, 0.4);
    tree.limb(v(0.06, 1.3, 0.03), v(-0.04, 2.6, -0.05), [0.1, 0.02], near ? 5 : 3, trunkColor, 0.4);
    const boughs = [[0.62, 1.75, 0.2, 0.95], [-0.55, 1.95, 0.25, 1.15], [0.1, 2.05, -0.62, 1.3], [0.3, 2.3, 0.4, 1.6]] as const;
    for (const [x, y, z, from] of near ? boughs : boughs.slice(0, 3)) {
      const tip = v(x, y, z);
      const root = v(0.04, from, 0.02);
      tree.limb(root, tip, [0.06, 0.018], near ? 4 : 3, crownColor);
      if (!near) continue;
      const fork = root.clone().lerp(tip, 0.55);
      tree.limb(fork, fork.clone().add(v(x * 0.1 + z * 0.35, 0.38, z * 0.1 - x * 0.35)), [0.03, 0.01], 3, crownColor);
      tree.limb(fork, fork.clone().add(v(x * 0.35 - z * 0.3, 0.1, z * 0.35 + x * 0.3)), [0.03, 0.01], 3, crownColor);
    }
    return tree.build();
  }

  /** Hangs `clumps` on `tree`: all of them under many sprays when `near`, else the largest four under a few big ones. */
  private crown(tree: TreeMeshBuilder, clumps: readonly Clump[], near: boolean, spray: number, color: number): TreeMeshBuilder {
    // As many as cover the clump, whatever its size.
    const sprays = (c: Clump, most: number): number => Math.round(most * (c.radius / clumps[0].radius) ** 2);
    if (!near) {
      for (const c of clumps.slice(0, 4)) tree.clump(c, color, 0.85).sprays(c, sprays(c, 22), spray * 1.8, color);
      return tree;
    }
    // A dark ball inside, seen through the gaps of a shaggy coat of leaves.
    for (const c of clumps) tree.clump({ ...c, radius: c.radius * 0.9 }, color, 0.6).sprays(c, sprays(c, 120), spray, color);
    return tree;
  }
}
