// The Iron mine: a low mound of dark ore rock at the back with a timber-framed adit cut into its face, a heap of rusty
// ore and a small handcart in front.
import * as THREE from 'three';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import type { BuildingShape } from './building-shape';
import { addLog } from './prop-parts';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';
import { shadeVariant } from './shade-variant';

/** The mound, in stacked layers from its wide base (back, low z) to its top. */
const MOUND: readonly BoxSpec[] = [
  { x0: 0.12, z0: 0.12, x1: 1.88, z1: 1.05, y0: 0, y1: 0.75 },
  { x0: 0.25, z0: 0.15, x1: 1.75, z1: 0.85, y0: 0.75, y1: 1.2 },
  { x0: 0.5, z0: 0.2, x1: 1.45, z1: 0.65, y0: 1.2, y1: 1.45 },
];
const MOUND_SALT = 0x1e7;

/** The adit's dark opening in the mound's front face, and its frame: two posts and a lintel. */
const ADIT: BoxSpec = { x0: 0.75, z0: 0.95, x1: 1.25, z1: 1.07, y0: 0, y1: 0.62 };
const FRAME: readonly BoxSpec[] = [
  { x0: 0.67, z0: 1.02, x1: 0.77, z1: 1.12, y0: 0, y1: 0.72 },
  { x0: 1.23, z0: 1.02, x1: 1.33, z1: 1.12, y0: 0, y1: 0.72 },
  { x0: 0.6, z0: 1.0, x1: 1.4, z1: 1.14, y0: 0.66, y1: 0.78 },
];

/** Lumps of ore heaped in front, west of the adit. */
const ORE: readonly BoxSpec[] = [
  { x0: 0.2, z0: 1.3, x1: 0.62, z1: 1.7, y0: 0, y1: 0.22 },
  { x0: 0.3, z0: 1.38, x1: 0.55, z1: 1.6, y0: 0.22, y1: 0.36 },
  { x0: 0.55, z0: 1.5, x1: 0.78, z1: 1.78, y0: 0, y1: 0.16 },
];

export class IronMineShape implements BuildingShape {
  /** Creates a new Iron mine model (see `BuildingShape.build`). */
  public build(): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.IronMine];
    const shape = new ShapeBuilder().addFoundation(w, d, SHAPE_COLORS.darkStone);
    MOUND.forEach((layer, i) => shape.addBox(layer, shadeVariant(SHAPE_COLORS.ore, MOUND_SALT, i, 0.12), SHAPE_COLORS.ore));
    for (const [x, y] of [[0.4, 0.5], [1.5, 0.3], [1.0, 1.0]]) {
      shape.addBox({ x0: x, x1: x + 0.18, z0: 0.84, z1: 1.07, y0: y, y1: y + 0.12 }, SHAPE_COLORS.rustOre);
    }
    shape.addBox(ADIT, SHAPE_COLORS.windowDark);
    for (const part of FRAME) shape.addBox(part, SHAPE_COLORS.timber);
    ORE.forEach((lump, i) => shape.addBox(lump, shadeVariant(SHAPE_COLORS.rustOre, MOUND_SALT, 10 + i, 0.15), SHAPE_COLORS.rustOre));
    // Broken rock along the stepped skyline and at the base of the outcrop.
    for (const [x, y, z, radius] of [
      [0.31, 0.81, 0.49, 0.27], [0.63, 1.22, 0.48, 0.31], [1.23, 1.31, 0.41, 0.35],
      [1.67, 0.87, 0.51, 0.29], [1.68, 0.43, 0.97, 0.24], [0.31, 0.32, 0.96, 0.28],
    ]) {
      const rock = new THREE.DodecahedronGeometry(radius);
      rock.rotateY(x * 7).scale(1, 1.29, 0.84).translate(x, y, z);
      shape.add(rock, SHAPE_COLORS.ore);
    }
    this.addCart(shape);
    return shape.build();
  }

  /** A small handcart east of the adit: a plank bed holding ore on two wheels, handles reaching south. */
  private addCart(shape: ShapeBuilder): void {
    shape.addBox({ x0: 1.3, x1: 1.75, z0: 1.3, z1: 1.65, y0: 0.16, y1: 0.28 }, SHAPE_COLORS.timber);
    shape.addBox({ x0: 1.35, x1: 1.7, z0: 1.35, z1: 1.6, y0: 0.28, y1: 0.4 }, SHAPE_COLORS.ore);
    for (const x of [1.27, 1.78]) {
      addLog(shape, { x, y: 0.13, z: 1.45, length: 0.04, radius: 0.12, axis: 'x' }, SHAPE_COLORS.darkTimber);
    }
    for (const x of [1.36, 1.64]) {
      shape.addBox({ x0: x, x1: x + 0.04, z0: 1.65, z1: 1.85, y0: 0.22, y1: 0.26 }, SHAPE_COLORS.darkTimber);
    }
  }
}
