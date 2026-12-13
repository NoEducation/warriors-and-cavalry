// The Blacksmith: an open-fronted timber workshop under a lean-to roof, a stone forge with glowing coals and a tall
// chimney at the back, and an anvil on a log block in front.
import type * as THREE from 'three';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import type { BuildingShape } from './building-shape';
import { addChimney } from './detail-parts';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** The back wall, the two side walls and the corner posts of the open front. */
const BACK: BoxSpec = { x0: 0.2, z0: 0.2, x1: 1.8, z1: 0.35, y0: 0, y1: 0.95 };
const SIDES: readonly BoxSpec[] = [
  { x0: 0.2, z0: 0.35, x1: 0.32, z1: 1.2, y0: 0, y1: 0.85 },
  { x0: 1.68, z0: 0.35, x1: 1.8, z1: 1.2, y0: 0, y1: 0.85 },
];
const POSTS: readonly BoxSpec[] = [
  { x0: 0.2, z0: 1.2, x1: 0.32, z1: 1.32, y0: 0, y1: 0.85 },
  { x0: 1.68, z0: 1.2, x1: 1.8, z1: 1.32, y0: 0, y1: 0.85 },
];
/** The roof: a plank slab sloping from the back wall to the front posts. */
const ROOF: readonly BoxSpec[] = [
  { x0: 0.12, z0: 0.12, x1: 1.88, z1: 0.8, y0: 0.95, y1: 1.03 },
  { x0: 0.12, z0: 0.8, x1: 1.88, z1: 1.4, y0: 0.85, y1: 0.93 },
];
/** The stone forge against the back wall, and its bed of coals. */
const FORGE: BoxSpec = { x0: 0.45, z0: 0.35, x1: 1.0, z1: 0.8, y0: 0, y1: 0.36 };
const COALS: BoxSpec = { x0: 0.52, z0: 0.42, x1: 0.93, z1: 0.73, y0: 0.36, y1: 0.4 };

export class BlacksmithShape implements BuildingShape {
  /** Creates a new Blacksmith model (see `BuildingShape.build`). */
  public build(): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.Blacksmith];
    const shape = new ShapeBuilder().addFoundation(w, d, SHAPE_COLORS.darkStone);
    shape.addBox(BACK, SHAPE_COLORS.timber);
    for (const part of [...SIDES, ...POSTS]) shape.addBox(part, SHAPE_COLORS.darkTimber);
    for (const part of ROOF) shape.addBox(part, SHAPE_COLORS.hutRoof);
    shape.addBox(FORGE, SHAPE_COLORS.stone);
    shape.addBox(COALS, SHAPE_COLORS.ember);
    addChimney(shape, 0.72, 0.27, 0.24, 0.36, 1.7);
    this.addAnvil(shape);
    return shape.build();
  }

  /** An anvil on a block of wood in front of the forge, and a quench tub beside it. */
  private addAnvil(shape: ShapeBuilder): void {
    shape.addBox({ x0: 1.13, x1: 1.37, z0: 1.43, z1: 1.67, y0: 0, y1: 0.32 }, SHAPE_COLORS.logs);
    shape.addBox({ x0: 1.15, x1: 1.35, z0: 1.47, z1: 1.63, y0: 0.32, y1: 0.4 }, SHAPE_COLORS.darkSteel);
    shape.addBox({ x0: 1.06, x1: 1.44, z0: 1.49, z1: 1.61, y0: 0.4, y1: 0.47 }, SHAPE_COLORS.steel);
    shape.addBox({ x0: 0.45, x1: 0.75, z0: 1.4, z1: 1.7, y0: 0, y1: 0.24 }, SHAPE_COLORS.darkTimber);
    shape.addBox({ x0: 0.49, x1: 0.71, z0: 1.44, z1: 1.66, y0: 0.24, y1: 0.25 }, SHAPE_COLORS.windowDark);
  }
}
