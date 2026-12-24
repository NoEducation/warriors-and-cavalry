// The Blacksmith: an open-fronted smithy with a rubble back wall and boarded sides under a slope of old boards, a stone
// forge with glowing coals and a tapering stack, bellows, an anvil on a stump, a quench trough and a heap of charcoal.
import * as THREE from 'three';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import type { ImprovableShape } from './building-shape';
import { addGreatBellows, addTallChimney } from './improvements/great-bellows';
import { addBoarding } from './rough-frame';
import { faceFrame, roughBox } from './rough-geometry';
import { addMasonry } from './rough-masonry';
import { addBarrel, addBasket } from './rough-props';
import { addBoardSlope } from './rough-roof';
import { addHewnBeam } from './rough-timber';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** The back wall, the forge against it and the stack over the forge. */
const BACK: BoxSpec = { x0: 0.24, z0: 0.22, x1: 1.76, z1: 0.4, y0: 0, y1: 1.18 };
const FORGE: BoxSpec = { x0: 0.5, z0: 0.4, x1: 1.1, z1: 0.84, y0: 0, y1: 0.38 };
const STACK: BoxSpec = { x0: 0.64, z0: 0.25, x1: 0.96, z1: 0.57, y0: 0.76, y1: 1.88 };
const FRONT = 1.3;
const EAVES = 0.86;
const YARD = 0.03;
const SALT = 0x51d;

export class BlacksmithShape implements ImprovableShape {
  /** Creates a new Blacksmith model (see `ImprovableShape.build`). */
  public build(level = 0): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.Blacksmith];
    const shape = new ShapeBuilder().addFoundation(w, d, SHAPE_COLORS.mud, YARD);
    addMasonry(shape, BACK, { salt: SALT, courseHeight: 0.2, stoneLength: 0.32, proud: 0.04 });
    this.addShed(shape);
    this.addForge(shape);
    this.addYard(shape);
    if (level >= 1) {
      addTallChimney(shape, { ...STACK, y0: STACK.y1 - 0.02, y1: 2.5 }, SALT + 500);
      addGreatBellows(shape, 0.13, 1.4, SALT + 600);
    }
    return shape.build();
  }

  /** The boarded sides, the front posts and beams, and two pieces of roof either side of the stack's foot. */
  private addShed(shape: ShapeBuilder): void {
    const sides: BoxSpec = { x0: 0.28, x1: 1.72, z0: 0.4, z1: 1.16, y0: 0.03, y1: 0.82 };
    for (const [i, side] of [{ ...sides, x1: sides.x0 + 0.03 }, { ...sides, x0: sides.x1 - 0.03 }].entries()) {
      shape.addBox(side, SHAPE_COLORS.door);
      addBoarding(shape, side, 'west', 0.13, SALT + 100 + i * 10);
      addBoarding(shape, side, 'east', 0.13, SALT + 120 + i * 10);
    }
    for (const x of [0.28, 1.0, 1.72]) addHewnBeam(shape, [x, 0, FRONT], [x, EAVES, FRONT], 0.1, SALT + 140 + Math.round(x * 5));
    addHewnBeam(shape, [0.16, EAVES, FRONT], [1.84, EAVES, FRONT], 0.09, SALT + 150);
    for (const [x, lean] of [[0.28, 0.24], [1.72, -0.24]]) addHewnBeam(shape, [x, 0.58, FRONT], [x + lean, EAVES, FRONT], 0.05, SALT + 151 + Math.round(x));
    for (const x of [0.28, 0.6, 1.0, 1.4, 1.72]) addHewnBeam(shape, [x, EAVES + 0.02, FRONT + 0.12], [x, 1.2, 0.26], 0.05, SALT + 160 + Math.round(x * 5));
    addBoardSlope(shape, { x0: 0.15, x1: 1.85, low: [1.46, 0.86], high: [0.18, 1.29] }, SALT + 200);
  }

  /** The forge: a rubble hearth full of coals under a stone hood and stack, with a bellows at its side. */
  private addForge(shape: ShapeBuilder): void {
    addMasonry(shape, FORGE, { salt: SALT + 300, courseHeight: 0.13, stoneLength: 0.2, proud: 0.035, faces: ['south', 'east', 'west'] });
    shape.addBox({ ...FORGE, y0: 0.3, y1: 0.36 }, SHAPE_COLORS.windowDark);
    for (let i = 0; i < 9; i++) {
      const [x, z] = [0.6 + (i % 3) * 0.17, 0.5 + Math.floor(i / 3) * 0.11];
      shape.add(new THREE.IcosahedronGeometry(0.065).rotateY(i).translate(x, 0.38, z), i % 4 === 3 ? SHAPE_COLORS.iron : SHAPE_COLORS.ember);
    }
    addMasonry(shape, STACK, { salt: SALT + 340, courseHeight: 0.16, stoneLength: 0.18, proud: 0.03, batter: { height: 0.4, spread: 0.12 } });
    const { x0, x1, z0, z1, y1 } = STACK;
    shape.add(roughBox({ x0: x0 - 0.05, x1: x1 + 0.05, z0: z0 - 0.05, z1: z1 + 0.05, y0: y1, y1: y1 + 0.07 }, 0.02, SALT + 380), SHAPE_COLORS.dressedStone);
    shape.addBox({ x0: x0 + 0.07, x1: x1 - 0.07, z0: z0 + 0.07, z1: z1 - 0.07, y0: y1, y1: y1 + 0.075 }, SHAPE_COLORS.windowDark);
    const bellows = new THREE.CylinderGeometry(0.15, 0.03, 0.4, 6).scale(1, 1, 0.5).rotateZ(-Math.PI / 2);
    shape.add(bellows.translate(1.33, 0.42, 0.62), SHAPE_COLORS.rope);
    addHewnBeam(shape, [1.4, 0, 0.62], [1.4, 0.36, 0.62], 0.06, SALT + 381);
  }

  /** The anvil with its horn and hammer, a quench trough, charcoal, a barrel, and tongs hung on the east post. */
  private addYard(shape: ShapeBuilder): void {
    shape.add(new THREE.CylinderGeometry(0.125, 0.14, 0.3, 8).translate(1.3, 0.15, 1.58), SHAPE_COLORS.logs);
    shape.add(roughBox({ x0: 1.22, x1: 1.38, z0: 1.53, z1: 1.63, y0: 0.3, y1: 0.37 }, 0.012, SALT + 400), SHAPE_COLORS.iron);
    shape.add(roughBox({ x0: 1.17, x1: 1.42, z0: 1.51, z1: 1.65, y0: 0.37, y1: 0.45 }, 0.008, SALT + 401), SHAPE_COLORS.darkSteel);
    shape.add(new THREE.ConeGeometry(0.055, 0.17, 6).rotateZ(Math.PI / 2).translate(1.09, 0.41, 1.58), SHAPE_COLORS.darkSteel);
    addHewnBeam(shape, [1.36, 0.47, 1.52], [1.36, 0.47, 1.76], 0.022, SALT + 402);
    shape.addBox({ x0: 1.32, x1: 1.4, z0: 1.51, z1: 1.55, y0: 0.45, y1: 0.5 }, SHAPE_COLORS.iron);
    const trough: BoxSpec = { x0: 0.42, x1: 0.86, z0: 1.48, z1: 1.7, y0: YARD, y1: 0.22 };
    shape.add(roughBox(trough, 0.02, SALT + 403), SHAPE_COLORS.logs);
    shape.addBox({ x0: 0.47, x1: 0.81, z0: 1.53, z1: 1.65, y0: 0.2, y1: 0.225 }, SHAPE_COLORS.darkSteel);
    addBasket(shape, 1.0, 1.72, YARD, 0.09, SHAPE_COLORS.windowDark, SALT + 404);
    addBarrel(shape, 1.68, 1.55, YARD, 0.1, SALT + 405);
    const post = faceFrame({ x0: 1.67, x1: 1.77, z0: 1.25, z1: FRONT + 0.05, y0: 0, y1: 1 }, 'south');
    for (const a of [1.7, 1.735]) addHewnBeam(shape, post.point(a, 0.38, 0.015), post.point(a, 0.66, 0.015), 0.016, SALT + 410, SHAPE_COLORS.iron, SHAPE_COLORS.iron);
  }
}
