// Tree species drawn by the TreeLayer, with their base sizes and colours. Purely visual: the simulation knows only "tree".

export const TreeSpecies = { Pine: 0, Oak: 1, Birch: 2, Dead: 3 } as const;
export type TreeSpecies = (typeof TreeSpecies)[keyof typeof TreeSpecies];

/** Every species, in id order. */
export const ALL_TREE_SPECIES: readonly TreeSpecies[] = Object.freeze([
  TreeSpecies.Pine,
  TreeSpecies.Oak,
  TreeSpecies.Birch,
  TreeSpecies.Dead,
]);

/** Static description of a species at scale 1, in world units and sRGB hex colours. */
export interface TreeSpeciesInfo {
  readonly name: string;
  /** Total height from the ground to the top of the crown (or of the highest branch for a dead tree). */
  readonly height: number;
  /** Widest horizontal radius of the crown (branch reach for a dead tree). */
  readonly crownRadius: number;
  readonly trunkColor: number;
  /** Foliage colour; for a dead tree, the colour of its bare branches. */
  readonly crownColor: number;
  /** How far single trees turn from the crown colour towards red or green, as a share of each channel. */
  readonly hueSwing: number;
}

export const TREE_SPECIES: Readonly<Record<TreeSpecies, TreeSpeciesInfo>> = Object.freeze({
  // Autumn: dark pines, rust oaks, birches turned dull gold, and grey dead wood.
  [TreeSpecies.Pine]: { name: 'Pine', height: 3.7, crownRadius: 0.9, trunkColor: 0x4a3220, crownColor: 0x2b4a2d, hueSwing: 0.1 },
  [TreeSpecies.Oak]: { name: 'Oak', height: 2.9, crownRadius: 1.15, trunkColor: 0x4a3626, crownColor: 0x92501f, hueSwing: 0.24 },
  [TreeSpecies.Birch]: { name: 'Birch', height: 3.3, crownRadius: 0.72, trunkColor: 0xc4beb0, crownColor: 0xb58a2c, hueSwing: 0.14 },
  [TreeSpecies.Dead]: { name: 'Dead tree', height: 2.6, crownRadius: 0.75, trunkColor: 0x5a534a, crownColor: 0x4e4740, hueSwing: 0 },
});
