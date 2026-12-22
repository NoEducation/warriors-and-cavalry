// The Hovel: a crooked cottage of hewn posts and lumpy daub on a rubble footing, under thick sagging thatch with a
// smoke hole, with a plank door, propped shutters, and firewood, a barrel and a basket in the yard.
import type * as THREE from 'three';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import type { BuildingShape } from './building-shape';
import { jitter, roughBox, type Vec3 } from './rough-geometry';
import { addMasonry } from './rough-masonry';
import { addPlankDoor, addPropShutter } from './rough-openings';
import { addBarrel, addBasket, addLitter, addSplitLogs } from './rough-props';
import { addSaggingThatch, thatchRidge } from './rough-thatch';
import { addDaubWall, addHewnBeam } from './rough-timber';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

const FOOTING: BoxSpec = { x0: 0.42, z0: 0.44, x1: 1.58, z1: 1.5, y0: 0, y1: 0.2 };
const WALLS: BoxSpec = { x0: 0.42, z0: 0.44, x1: 1.58, z1: 1.5, y0: 0.2, y1: 0.92 };
const ROOF = { rise: 0.76, overhang: 0.14 } as const;
const SALT = 0x3b1;
/** How far the trodden yard shows above the floor. */
const YARD = 0.03;

export class HovelShape implements BuildingShape {
  /** Creates a new Hovel model (see `BuildingShape.build`). */
  public build(): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.Hovel];
    const shape = new ShapeBuilder().addFoundation(w, d, SHAPE_COLORS.mud, YARD);
    addMasonry(shape, { ...FOOTING, x0: 0.4, x1: 1.6, z0: 0.42, z1: 1.52 }, { salt: SALT, courseHeight: 0.1, stoneLength: 0.17, proud: 0.045 });
    shape.addBox({ x0: 0.4, x1: 1.6, z0: 0.42, z1: 1.52, y0: 0.15, y1: 0.2 }, SHAPE_COLORS.mortar);
    addDaubWall(shape, WALLS, 'south', SALT + 1, { along: 0.88, up: 0.2, width: 0.2, height: 0.4 });
    addDaubWall(shape, WALLS, 'east', SALT + 2, { along: 0.75, up: 0.7, width: 0.36, height: 0.5 });
    addDaubWall(shape, WALLS, 'north', SALT + 3, { along: 0.3, up: 0.4, width: 0.3, height: 0.5 });
    addDaubWall(shape, WALLS, 'west', SALT + 4);
    this.addFrame(shape);
    addPlankDoor(shape, { wall: WALLS, face: 'south', along: 0.78, bottom: 0.16, width: 0.25, height: 0.5 }, SALT + 20);
    addPropShutter(shape, { wall: WALLS, face: 'south', along: 1.26, bottom: 0.52, width: 0.17, height: 0.17 }, SALT + 30);
    addPropShutter(shape, { wall: WALLS, face: 'east', along: 0.72, bottom: 0.52, width: 0.16, height: 0.17 }, SALT + 50);
    addPropShutter(shape, { wall: WALLS, face: 'west', along: 1.0, bottom: 0.52, width: 0.16, height: 0.17 }, SALT + 70);
    addSaggingThatch(shape, WALLS, ROOF.rise, ROOF.overhang, SALT + 90);
    this.addSmokeHole(shape);
    this.addYard(shape);
    return shape.build();
  }

  /** Crooked corner and middle posts, a sill, wall plates, and a brace across the front. */
  private addFrame(shape: ShapeBuilder): void {
    const { x0, x1, z0, z1, y0, y1 } = WALLS;
    let salt = SALT + 200;
    const beam = (from: Vec3, to: Vec3, thickness: number): void => addHewnBeam(shape, from, to, thickness, salt++);
    for (const x of [x0, x1]) {
      for (const z of [z0, z1]) beam([x + jitter(SALT, salt, 0.025), y0 - 0.04, z], [x, y1, z], 0.105);
    }
    for (const z of [z0, z1]) {
      beam([x0 - 0.06, y1 - 0.03, z], [x1 + 0.06, y1 - 0.03, z], 0.09);
      beam([x0 - 0.04, y0 + 0.02, z], [x1 + 0.04, y0 + 0.02, z], 0.08);
      beam([1.02, y0, z], [1.05, y1, z], 0.08);
    }
    for (const x of [x0, x1]) {
      beam([x, y1 - 0.02, z0 - 0.06], [x, y1 - 0.02, z1 + 0.06], 0.09);
      beam([x, y0 + 0.02, z0 - 0.04], [x, y0 + 0.02, z1 + 0.04], 0.08);
      beam([x, y0, 1.03], [x, y1 + 0.6, 0.97], 0.08);
      beam([x, y1 + 0.02, z0 + 0.2], [x, y1 + 0.38, 0.95], 0.06);
      beam([x, y1 + 0.02, z1 - 0.2], [x, y1 + 0.38, 0.99], 0.06);
    }
    beam([1.5, y0 + 0.04, z1], [1.1, y1 - 0.05, z1], 0.06);
  }

  /** A sooty gap in the ridge under a little raised cap, where the hearth smoke gets out. */
  private addSmokeHole(shape: ShapeBuilder): void {
    const [x0, x1, zc] = [1.12, 1.36, (WALLS.z0 + WALLS.z1) / 2];
    const ridge = WALLS.y1 + thatchRidge(ROOF.rise, 0.55);
    shape.add(roughBox({ x0, x1, z0: zc - 0.12, z1: zc + 0.12, y0: ridge - 0.12, y1: ridge + 0.11 }, 0.015, SALT), SHAPE_COLORS.windowDark);
    for (const x of [x0, x1]) {
      for (const side of [-1, 1]) addHewnBeam(shape, [x, ridge - 0.12, zc + side * 0.12], [x, ridge + 0.14, zc + side * 0.12], 0.035, SALT + 300 + side);
    }
    const cap: BoxSpec = { x0: x0 - 0.02, x1: x1 + 0.02, z0: zc - 0.13, z1: zc + 0.13, y0: ridge, y1: ridge + 0.13 };
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = cap.x0 + ((i + 0.5) * (cap.x1 - cap.x0)) / 4;
        addHewnBeam(shape, [x, cap.y1 - 0.02, zc + side * 0.19], [x, cap.y1 + 0.12, zc - side * 0.01], 0.075, SALT + 310 + i * 2 + side, SHAPE_COLORS.rottenThatch, SHAPE_COLORS.oldThatch);
      }
    }
  }

  /** Split firewood under the east eaves, a water barrel, a basket of turnips and trodden straw by the door. */
  private addYard(shape: ShapeBuilder): void {
    addSplitLogs(shape, 1.63, 0.98, YARD, 0.18, 0.46, 3, SALT + 400);
    addBarrel(shape, 0.3, 1.64, YARD, 0.085, SALT + 410);
    addBasket(shape, 1.28, 1.7, YARD, 0.08, SHAPE_COLORS.dampDaub, SALT + 420);
    addLitter(shape, 0.5, 1.56, YARD, 0.62, 0.26, 16, SALT + 430);
  }
}
