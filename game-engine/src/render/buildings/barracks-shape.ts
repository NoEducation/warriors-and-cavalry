// The Barracks: a small fort of its own. A two-storey hall, stone below and jettied timber and daub above, under a steep
// board roof and hung with kite shields; a lookout tower on stilts; and a drill yard inside a palisade of sharpened
// stakes, with a spear rack, a straw target, a pell and a fire basket.
import type * as THREE from 'three';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import { addArmourStand, addFireBasket, addKiteShield, addPell, addSpearRack, addTarget } from './arms-props';
import type { ImprovableShape } from './building-shape';
import type { FaceSpot } from './detail-parts';
import { addBoarding, addCrookedFrame } from './rough-frame';
import { faceFrame, jitter } from './rough-geometry';
import { addMasonry } from './rough-masonry';
import { addLoop, addPropShutter, addRoundArch, openingHole } from './rough-openings';
import { addLitter } from './rough-props';
import { addBoardGable } from './rough-roof';
import { addDaubWall, addHewnBeam } from './rough-timber';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS as C } from './shape-parts';
import { addLadder, addStake } from './yard-props';

/** The hall's stone ground floor and the timber storey standing out over it. */
const LOWER: BoxSpec = { x0: 0.36, x1: 1.94, z0: 0.36, z1: 1.3, y0: 0, y1: 0.68 };
const UPPER: BoxSpec = { x0: 0.29, x1: 2.01, z0: 0.29, z1: 1.39, y0: 0.72, y1: 1.24 };
/** The lookout's boarded box, on four stilts in the north-east corner. */
const LOOKOUT: BoxSpec = { x0: 2.22, x1: 2.76, z0: 0.3, z1: 0.84, y0: 1.5, y1: 1.76 };
/** The palisade: the line its stakes stand on, their spacing, and the gap for the gate at the front. */
const PALISADE = { edge: 0.18, step: 0.125, radius: 0.056, height: 0.56, gate: [1.2, 1.8] } as const;
const YARD = 0.03;
const SALT = 0xba2;

export class BarracksShape implements ImprovableShape {
  /** Creates a new Barracks model (see `ImprovableShape.build`); a level fills the yard with more to train on. */
  public build(level = 0): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.Barracks];
    const shape = new ShapeBuilder().addFoundation(w, d, C.mud, YARD);
    this.addHall(shape);
    this.addLookout(shape);
    this.addPalisade(shape, w, d);
    addSpearRack(shape, 0.42, 1.78, YARD, 0.6, 5, SALT + 700);
    addTarget(shape, 2.45, 1.75, YARD, SALT + 720);
    addPell(shape, 0.75, 2.4, YARD, SALT + 740);
    addFireBasket(shape, 2.1, 2.42, YARD, SALT + 760);
    addLitter(shape, 1.0, 1.6, YARD, 1.0, 1.1, 7, SALT + 780);
    if (level > 0) {
      addPell(shape, 1.12, 2.3, YARD, SALT + 900);
      addPell(shape, 0.45, 2.05, YARD, SALT + 910);
      addTarget(shape, 1.95, 1.75, YARD, SALT + 920);
      addSpearRack(shape, 1.28, 1.6, YARD, 0.4, 4, SALT + 940);
      addArmourStand(shape, 2.52, 2.3, YARD, SALT + 980);
    }
    return shape.build();
  }

  /** The hall: an arched door and loops in the stone, shuttered openings above, and shields along the upper wall. */
  private addHall(shape: ShapeBuilder): void {
    const door: FaceSpot = { wall: LOWER, face: 'south', along: 1.15, bottom: 0.04, width: 0.34, height: 0.58 };
    const loop = (face: FaceSpot['face'], along: number): FaceSpot => ({ wall: LOWER, face, along, bottom: 0.24, width: 0.06, height: 0.26 });
    const loops = [loop('south', 0.65), loop('south', 1.65), loop('east', 0.83), loop('west', 0.83)];
    addMasonry(shape, LOWER, { salt: SALT, courseHeight: 0.22, stoneLength: 0.34, proud: 0.04, holes: [door, ...loops].map(openingHole) });
    addRoundArch(shape, door, 0.052, SALT + 100, 'door');
    loops.forEach((at, i) => addLoop(shape, at, 0.05, SALT + 200 + i * 20));
    shape.addBox({ ...UPPER, y0: LOWER.y1 - 0.01 }, C.door);
    for (const x of [0.45, 0.8, 1.15, 1.5, 1.85]) addHewnBeam(shape, [x, 0.69, 0.24], [x, 0.69, 1.44], 0.07, SALT + 300 + Math.round(x * 20));
    addDaubWall(shape, UPPER, 'south', SALT + 320);
    addDaubWall(shape, UPPER, 'north', SALT + 321);
    addDaubWall(shape, UPPER, 'east', SALT + 322, { along: 0.75, up: 0.4, width: 0.36, height: 0.5 });
    addDaubWall(shape, UPPER, 'west', SALT + 323);
    addCrookedFrame(shape, UPPER, 0.08, [0.72, 1.15, 1.58], [0.84], SALT + 340);
    for (const [x, lean] of [[0.31, 0.36], [1.99, -0.36]]) addHewnBeam(shape, [x, 0.78, UPPER.z1], [x + lean, 1.18, UPPER.z1], 0.055, SALT + 380 + Math.round(x));
    addPropShutter(shape, { wall: UPPER, face: 'south', along: 0.93, bottom: 0.92, width: 0.16, height: 0.17 }, SALT + 400);
    addPropShutter(shape, { wall: UPPER, face: 'south', along: 1.37, bottom: 0.92, width: 0.16, height: 0.17 }, SALT + 420);
    addPropShutter(shape, { wall: UPPER, face: 'west', along: 0.6, bottom: 0.92, width: 0.16, height: 0.17 }, SALT + 440);
    const front = faceFrame({ ...UPPER, z1: UPPER.z1 + 0.035 }, 'south');
    addKiteShield(shape, front, 0.52, 1.15, 0.36, C.banner, C.cropGold);
    addKiteShield(shape, front, 1.78, 1.15, 0.36, C.cropGold, C.banner);
    addBoardGable(shape, UPPER, 0.86, 0.1, SALT + 460);
  }

  /** The lookout: a boarded box under its own little roof on braced stilts, with a ladder up its front. */
  private addLookout(shape: ShapeBuilder): void {
    const { x0, x1, z0, z1, y0, y1 } = LOOKOUT;
    const roof = 2.12;
    for (const [i, [x, z]] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].entries()) {
      addHewnBeam(shape, [x, 0, z], [x, roof, z], 0.075, SALT + 500 + i);
    }
    for (const [k, y] of [0.12, 0.8].entries()) {
      addHewnBeam(shape, [k ? x1 : x0, y, z1], [k ? x0 : x1, y + 0.62, z1], 0.045, SALT + 510 + k);
      for (const x of k ? [x1] : [x0, x1]) addHewnBeam(shape, [x, y, k ? z1 : z0], [x, y + 0.62, k ? z0 : z1], 0.045, SALT + 520 + k * 2 + Math.round(x));
    }
    shape.addBox({ x0: x0 - 0.05, x1: x1 + 0.05, z0: z0 - 0.05, z1: z1 + 0.05, y0: y0 - 0.05, y1: y0 }, C.oldBoard);
    for (const [i, face] of (['south', 'north', 'east', 'west'] as const).entries()) addBoarding(shape, LOOKOUT, face, 0.11, SALT + 540 + i * 10);
    shape.addBox({ ...LOOKOUT, y1: y0 + 0.02 }, C.door);
    addBoardGable(shape, { x0, x1, z0, z1, y0: y1, y1: roof - 0.02 }, 0.36, 0.09, SALT + 600);
    addLadder(shape, [2.49, YARD, 1.18], [2.49, y0 + 0.12, z1 + 0.04], 0.17, SALT + 650);
  }

  /** Sharpened stakes along the west, south and east of the yard, taller posts at the gate and a rail behind them. */
  private addPalisade(shape: ShapeBuilder, w: number, d: number): void {
    const { edge, step, radius, height, gate } = PALISADE;
    let index = SALT + 800;
    const stake = (x: number, z: number, top = height): void => {
      addStake(shape, x + jitter(index, 1, 0.008), z + jitter(index, 2, 0.012), 0, top + jitter(index, 3, 0.05), radius, index++);
    };
    for (let z = 1.48; z < d - edge - 0.05; z += step) {
      stake(edge + 0.03, z);
      stake(w - edge - 0.03, z);
    }
    for (let x = edge + 0.03; x < w - edge; x += step) if (x < gate[0] - 0.05 || x > gate[1] + 0.05) stake(x, d - edge - 0.03);
    for (const x of gate) addStake(shape, x, d - edge - 0.03, 0, 0.86, 0.065, index++);
    const rail = height * 0.62;
    const inner = edge + 0.09;
    for (const x of [inner, w - inner]) addHewnBeam(shape, [x, rail, 1.44], [x, rail, d - inner], 0.04, index++);
    addHewnBeam(shape, [inner, rail, d - inner], [gate[0], rail, d - inner], 0.04, index++);
    addHewnBeam(shape, [gate[1], rail, d - inner], [w - inner, rail, d - inner], 0.04, index++);
  }
}
