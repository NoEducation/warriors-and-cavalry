// The Armourer: a plastered, timber-framed workshop under a thatch roof, with a breastplate on a wooden stand and a
// rack of shields by the door.
import type * as THREE from 'three';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import type { BuildingShape } from './building-shape';
import { addDoor, addPlinth, addTimberFrame, addWindow } from './detail-parts';
import { addThatchRoof } from './roof-parts';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** The workshop body, set back so the stand fits in front. */
const WALLS: BoxSpec = { x0: 0.25, z0: 0.2, x1: 1.75, z1: 1.15, y0: 0, y1: 0.8 };

export class ArmourerShape implements BuildingShape {
  /** Creates a new Armourer model (see `BuildingShape.build`). */
  public build(): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.Armourer];
    const shape = new ShapeBuilder().addFoundation(w, d);
    shape.addBox(WALLS, SHAPE_COLORS.plaster);
    addPlinth(shape, WALLS, 0.12, 0.04);
    addTimberFrame(shape, WALLS, 0.07);
    addDoor(shape, { wall: WALLS, face: 'south', along: 0.6, bottom: 0.12, width: 0.26, height: 0.5 });
    addWindow(shape, { wall: WALLS, face: 'south', along: 1.25, bottom: 0.4, width: 0.2, height: 0.2 });
    addThatchRoof(shape, WALLS, 0.6, 0.14, SHAPE_COLORS.straw);
    this.addStand(shape);
    return shape.build();
  }

  /** A breastplate on a post-and-crossbar stand in front of the east window. */
  private addStand(shape: ShapeBuilder): void {
    shape.addBox({ x0: 1.36, x1: 1.42, z0: 1.5, z1: 1.56, y0: 0, y1: 0.62 }, SHAPE_COLORS.darkTimber);
    shape.addBox({ x0: 1.2, x1: 1.58, z0: 1.5, z1: 1.56, y0: 0.56, y1: 0.6 }, SHAPE_COLORS.darkTimber);
    shape.addBox({ x0: 1.24, x1: 1.54, z0: 1.56, z1: 1.66, y0: 0.3, y1: 0.58 }, SHAPE_COLORS.steel);
    shape.addBox({ x0: 1.3, x1: 1.48, z0: 1.66, z1: 1.7, y0: 0.34, y1: 0.54 }, SHAPE_COLORS.darkSteel);
  }
}
