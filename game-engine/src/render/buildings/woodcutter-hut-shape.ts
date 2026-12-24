// The Woodcutter's hut: a cabin of stacked round logs crossed at the corners, on a stone footing under a ragged board
// roof, with a log pile, a chopping block, a sawing trestle and split firewood in front.
import type * as THREE from 'three';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import type { ImprovableShape } from './building-shape';
import { addAxeYard, addSawpit } from './improvements/woodcutter-yard';
import { addChoppingBlock, addLogPile } from './prop-parts';
import { addLogWalls } from './rough-frame';
import { addMasonry } from './rough-masonry';
import { addPlankDoor, addPropShutter } from './rough-openings';
import { addLitter, addSplitLogs } from './rough-props';
import { addBoardGable } from './rough-roof';
import { addHewnBeam } from './rough-timber';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** The stone footing and the cabin, set back to leave room in front for the log pile. */
const FOOTING: BoxSpec = { x0: 0.34, z0: 0.37, x1: 1.66, z1: 1.18, y0: 0, y1: 0.12 };
const WALLS: BoxSpec = { x0: 0.32, z0: 0.35, x1: 1.68, z1: 1.2, y0: 0.12, y1: 0.9 };
const YARD = 0.03;
const SALT = 0x2b7;

export class WoodcutterHutShape implements ImprovableShape {
  /** Creates a new Woodcutter's hut model (see `ImprovableShape.build`). */
  public build(level = 0): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.WoodcutterHut];
    const shape = new ShapeBuilder().addFoundation(w, d, SHAPE_COLORS.mud, YARD);
    addMasonry(shape, FOOTING, { salt: SALT, courseHeight: 0.12, stoneLength: 0.2, proud: 0.045 });
    addLogWalls(shape, WALLS, 7, SALT + 1);
    addPlankDoor(shape, { wall: WALLS, face: 'south', along: 0.68, bottom: 0.12, width: 0.27, height: 0.52 }, SALT + 100);
    addPropShutter(shape, { wall: WALLS, face: 'south', along: 1.26, bottom: 0.46, width: 0.18, height: 0.17 }, SALT + 120);
    addPropShutter(shape, { wall: WALLS, face: 'east', along: 0.72, bottom: 0.46, width: 0.18, height: 0.17 }, SALT + 140);
    addBoardGable(shape, WALLS, 0.62, 0.15, SALT + 200);
    addLogPile(shape, { x: 0.72, z: d - 0.37, floor: YARD }, 0.9, 0.075, 3, 'x');
    addChoppingBlock(shape, 1.36, 1.5, YARD);
    addSplitLogs(shape, 1.71, 0.5, YARD, 0.12, 0.55, 5, SALT + 400);
    this.addTrestle(shape);
    addLitter(shape, 1.15, 1.4, YARD, 0.65, 0.4, 14, SALT + 440);
    if (level >= 1) addAxeYard(shape);
    if (level >= 2) addSawpit(shape);
    return shape.build();
  }

  /** A sawing trestle: two crossed pairs of legs with a log lying in them. */
  private addTrestle(shape: ShapeBuilder): void {
    for (const x of [1.4, 1.66]) {
      addHewnBeam(shape, [x, YARD, 1.62], [x, 0.36, 1.8], 0.035, SALT + 420 + Math.round(x * 10));
      addHewnBeam(shape, [x, YARD, 1.8], [x, 0.36, 1.62], 0.035, SALT + 430 + Math.round(x * 10));
    }
    addHewnBeam(shape, [1.27, 0.27, 1.71], [1.8, 0.27, 1.71], 0.1, SALT + 439, SHAPE_COLORS.logs);
  }
}
