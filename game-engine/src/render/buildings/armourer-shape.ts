// The Armourer: a low workshop of rubble stone and daub under thick sagging thatch, with kite shields hung on its
// front, a mail shirt and helmet on a stand, a workbench with a helmet on it and spears against the wall.
import * as THREE from 'three';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import { addArmourStand, addKiteShield, addSpear } from './arms-props';
import type { ImprovableShape } from './building-shape';
import { addGreatBellows, addTallChimney } from './improvements/great-bellows';
import type { FaceSpot } from './detail-parts';
import { addCrookedFrame } from './rough-frame';
import { faceFrame, roughBox } from './rough-geometry';
import { addMasonry } from './rough-masonry';
import { addPlankDoor, addPropShutter } from './rough-openings';
import { addBarrel, addLitter } from './rough-props';
import { addSaggingThatch } from './rough-thatch';
import { addDaubWall, addHewnBeam } from './rough-timber';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS as C } from './shape-parts';

/** The stone lower wall and the framed daub above it, set back so the stand fits in front. */
const STONE: BoxSpec = { x0: 0.3, z0: 0.32, x1: 1.7, z1: 1.18, y0: 0, y1: 0.4 };
const WALLS: BoxSpec = { ...STONE, y0: 0.4, y1: 0.88 };
const DOOR: FaceSpot = { wall: STONE, face: 'south', along: 0.62, bottom: 0.05, width: 0.27, height: 0.6 };
/** The chimney the great bellows need, through the back of the thatch. */
const CHIMNEY: BoxSpec = { x0: 1.24, z0: 0.3, x1: 1.54, z1: 0.6, y0: 0.7, y1: 2.05 };
const YARD = 0.03;
const SALT = 0xa43;

export class ArmourerShape implements ImprovableShape {
  /** Creates a new Armourer model (see `ImprovableShape.build`). */
  public build(level = 0): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.Armourer];
    const shape = new ShapeBuilder().addFoundation(w, d, C.mud, YARD);
    const hole = { face: 'south', from: 0.44, to: 0.8, bottom: 0, top: 0.7 } as const;
    addMasonry(shape, STONE, { salt: SALT, courseHeight: 0.13, stoneLength: 0.22, proud: 0.04, holes: [hole] });
    for (const [i, face] of (['south', 'north', 'east', 'west'] as const).entries()) {
      addDaubWall(shape, WALLS, face, SALT + 50 + i, face === 'east' ? { along: 0.7, up: 0.5, width: 0.4, height: 0.5 } : undefined);
    }
    addCrookedFrame(shape, WALLS, 0.075, [0.9], [0.75], SALT + 60);
    addPlankDoor(shape, DOOR, SALT + 100);
    addPropShutter(shape, { wall: WALLS, face: 'west', along: 0.95, bottom: 0.54, width: 0.17, height: 0.17 }, SALT + 120);
    const front = faceFrame({ ...WALLS, z1: WALLS.z1 + 0.035 }, 'south');
    addKiteShield(shape, front, 1.08, 0.8, 0.36, C.banner, C.daub);
    addKiteShield(shape, front, 1.32, 0.8, 0.36, C.daub, C.iron);
    addKiteShield(shape, front, 1.56, 0.8, 0.36, C.cropGold, C.banner);
    addSaggingThatch(shape, WALLS, 0.68, 0.13, SALT + 200);
    addArmourStand(shape, 1.58, 1.6, YARD, SALT + 300);
    this.addBench(shape);
    for (const x of [0.36, 0.43]) addSpear(shape, x, 1.44, YARD, 0.78, 0.16, SALT + 340 + Math.round(x * 100));
    addBarrel(shape, 0.32, 1.68, YARD, 0.09, SALT + 350);
    addLitter(shape, 0.5, 1.35, YARD, 0.5, 0.4, 10, SALT + 360);
    if (level >= 1) {
      addTallChimney(shape, CHIMNEY, SALT + 500);
      addGreatBellows(shape, 0.13, 0.8, SALT + 600);
    }
    return shape.build();
  }

  /** A split-log bench with a helmet to be hammered and an iron plate on it. */
  private addBench(shape: ShapeBuilder): void {
    shape.add(roughBox({ x0: 0.84, x1: 1.32, z0: 1.52, z1: 1.72, y0: 0.27, y1: 0.33 }, 0.015, SALT + 320), C.oldWood);
    for (const x of [0.89, 1.27]) for (const z of [1.56, 1.68]) addHewnBeam(shape, [x, YARD, z], [x, 0.28, z], 0.035, SALT + 321);
    shape.add(new THREE.CylinderGeometry(0.06, 0.065, 0.06, 8).translate(0.97, 0.36, 1.62), C.steel);
    shape.add(new THREE.ConeGeometry(0.06, 0.09, 8).translate(0.97, 0.435, 1.62), C.steel);
    shape.add(roughBox({ x0: 1.1, x1: 1.24, z0: 1.57, z1: 1.68, y0: 0.33, y1: 0.345 }, 0.01, SALT + 322), C.darkSteel);
  }
}
