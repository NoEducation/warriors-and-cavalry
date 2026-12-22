// The Siege workshop: an open shed of heavy crooked timber with a rubble back wall under sagging thatch, a hoist beam,
// and in the yard a half-built stone thrower, spare plank wheels, hewn beams and a heap of shot.
import type * as THREE from 'three';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import type { BuildingShape } from './building-shape';
import { addMasonry } from './rough-masonry';
import { addBarrel, addBasket, addLitter } from './rough-props';
import { addSaggingThatch } from './rough-thatch';
import { addHewnBeam } from './rough-timber';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS as C } from './shape-parts';
import { addRock, addWheel } from './yard-props';

/** The space under the roof, and the rubble wall at its back. */
const SHED: BoxSpec = { x0: 0.38, x1: 2.62, z0: 0.36, z1: 1.52, y0: 0, y1: 1.16 };
const BACK: BoxSpec = { x0: 0.38, x1: 2.62, z0: 0.3, z1: 0.46, y0: 0, y1: 1.1 };
const YARD = 0.03;
const SALT = 0x91e;

export class SiegeWorkshopShape implements BuildingShape {
  /** Creates a new Siege workshop model (see `BuildingShape.build`). */
  public build(): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.SiegeWorkshop];
    const shape = new ShapeBuilder().addFoundation(w, d, C.mud, YARD);
    addMasonry(shape, BACK, { salt: SALT, courseHeight: 0.24, stoneLength: 0.42, proud: 0.045 });
    this.addShed(shape);
    this.addThrower(shape);
    this.addYard(shape);
    return shape.build();
  }

  /** Heavy posts, plates, braces and a hoist beam jutting from the front, under the thatch. */
  private addShed(shape: ShapeBuilder): void {
    const { x0, x1, z0, z1, y1 } = SHED;
    let salt = SALT + 200;
    for (const x of [x0, 1.5, x1]) {
      addHewnBeam(shape, [x, 0, z1], [x, y1, z1], 0.15, salt++);
      addHewnBeam(shape, [x, y1 - 0.02, z0 - 0.06], [x, y1 - 0.02, z1 + 0.08], 0.11, salt++);
      for (const lean of [-0.3, 0.3]) {
        if (x + lean > x0 && x + lean < x1) addHewnBeam(shape, [x, y1 - 0.36, z1], [x + lean, y1 - 0.02, z1], 0.07, salt++);
      }
    }
    for (const z of [z0, z1]) addHewnBeam(shape, [x0 - 0.1, y1, z], [x1 + 0.1, y1, z], 0.12, salt++);
    addHewnBeam(shape, [1.9, y1 - 0.12, 0.5], [1.9, y1 - 0.12, 1.98], 0.1, salt++);
    addHewnBeam(shape, [1.9, 0.74, 1.88], [1.9, y1 - 0.12, 1.88], 0.022, salt++, C.rope, C.rope);
    addHewnBeam(shape, [1.68, 0.68, 1.88], [2.14, 0.72, 1.88], 0.1, salt++, C.logs);
    shape.addBox({ x0: x0 + 0.1, x1: 1.3, z0: 0.6, z1: 0.95, y0: 0.4, y1: 0.46 }, C.oldWood); // the workbench
    for (const x of [x0 + 0.16, 1.24]) for (const z of [0.65, 0.9]) addHewnBeam(shape, [x, YARD, z], [x, 0.42, z], 0.05, salt++);
    addSaggingThatch(shape, SHED, 0.82, 0.14, SALT + 300);
  }

  /** A stone thrower on the stocks: a braced frame on beams, with its long arm raised and a rope sling. */
  private addThrower(shape: ShapeBuilder): void {
    let salt = SALT + 500;
    const beam = (from: readonly [number, number, number], to: readonly [number, number, number], t: number): void => addHewnBeam(shape, from, to, t, salt++);
    for (const z of [2.02, 2.42]) {
      beam([0.38, 0.09, z], [1.42, 0.09, z], 0.09);
      beam([0.62, 0.1, z], [0.86, 0.78, z], 0.07);
      beam([1.14, 0.1, z], [0.9, 0.78, z], 0.07);
    }
    for (const x of [0.46, 1.34]) beam([x, 0.12, 1.94], [x, 0.12, 2.5], 0.08);
    beam([0.88, 0.77, 1.92], [0.88, 0.77, 2.52], 0.08);
    beam([0.5, 0.5, 2.22], [1.5, 1.38, 2.22], 0.07);
    shape.addBox({ x0: 0.4, x1: 0.62, z0: 2.11, z1: 2.33, y0: 0.32, y1: 0.54 }, C.oldBoard); // the counterweight box
    addHewnBeam(shape, [1.5, 1.38, 2.22], [1.44, 0.98, 2.22], 0.018, salt++, C.rope, C.rope);
    addRock(shape, 1.44, 0.95, 2.22, 0.06, C.rubble, salt);
  }

  /** Spare wheels, a heap of round shot, squared beams waiting to be used, a barrel and a basket of pegs. */
  private addYard(shape: ShapeBuilder): void {
    for (const [i, x] of [2.1, 2.36].entries()) addWheel(shape, x, 0.27, 1.72 + i * 0.05, 0.24, 'z', SALT + 600 + i);
    for (const [i, [x, y, z]] of [[2.1, 0.12, 2.3], [2.33, 0.12, 2.28], [2.55, 0.12, 2.34], [2.2, 0.12, 2.51], [2.43, 0.12, 2.52], [2.22, 0.29, 2.39], [2.43, 0.29, 2.4]].entries()) {
      addRock(shape, x, y, z, 0.115, C.rubble, SALT + 620 + i);
    }
    for (let i = 0; i < 3; i++) addHewnBeam(shape, [0.35, 0.08 + (i === 2 ? 0.09 : 0), 2.68 + (i % 2) * 0.1], [1.6, 0.08 + (i === 2 ? 0.09 : 0), 2.68 + (i % 2) * 0.1], 0.09, SALT + 640 + i);
    addBarrel(shape, 1.76, 2.62, YARD, 0.1, SALT + 650);
    addBasket(shape, 1.72, 2.28, YARD, 0.085, C.wattle, SALT + 660);
    addLitter(shape, 0.5, 1.55, YARD, 1.9, 1.0, 18, SALT + 670);
  }
}
