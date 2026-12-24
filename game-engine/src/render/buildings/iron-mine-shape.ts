// The Iron mine: a craggy outcrop of dark, rust-streaked rock with a timbered adit cut into its face, a windlass on
// top, heaps of ore, a loaded handcart, a basket and a barrel in front.
import * as THREE from 'three';
import { hash2 } from '../../sim/rng';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import type { ImprovableShape } from './building-shape';
import { addWindingFrame } from './improvements/mine-headframe';
import { addBarrel, addBasket } from './rough-props';
import { roughBox } from './rough-geometry';
import { addHewnBeam } from './rough-timber';
import { ShapeBuilder } from './shape-builder';
import { SHAPE_COLORS as C } from './shape-parts';
import { shadeVariant } from './shade-variant';
import { addHandcart, addRock } from './yard-props';

/** The outcrop's boulders: x, y, z and radius, from the big ones at its heart to the broken edges. */
const BOULDERS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0.45, 0.35, 0.55, 0.34], [0.8, 0.62, 0.45, 0.33], [1.2, 0.68, 0.45, 0.35], [1.55, 0.38, 0.55, 0.33],
  [0.62, 0.92, 0.42, 0.28], [1.02, 1.12, 0.42, 0.32], [1.4, 0.98, 0.42, 0.28], [0.36, 0.2, 0.92, 0.22],
  [1.66, 0.2, 0.92, 0.2], [0.55, 0.52, 0.86, 0.22], [1.46, 0.52, 0.86, 0.22], [1.0, 0.92, 0.78, 0.25],
  [0.32, 0.6, 0.36, 0.2], [1.7, 0.62, 0.36, 0.18], [0.76, 0.88, 0.82, 0.17], [1.27, 0.86, 0.82, 0.18],
];
const YARD = 0.03;
const SALT = 0x1e7;

export class IronMineShape implements ImprovableShape {
  /** Creates a new Iron mine model (see `ImprovableShape.build`). */
  public build(level = 0): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.IronMine];
    const shape = new ShapeBuilder().addFoundation(w, d, C.mud, YARD);
    this.addOutcrop(shape);
    this.addAdit(shape);
    this.addWindlass(shape);
    for (let i = 0; i < 15; i++) {
      const [x, z] = [0.26 + 0.42 * hash2(SALT, i, 1), 1.3 + 0.42 * hash2(SALT, i, 2)];
      const height = 0.2 * (1 - Math.hypot(x - 0.47, z - 1.51) / 0.3);
      addRock(shape, x, YARD + 0.05 + Math.max(0, height), z, 0.06 + 0.04 * hash2(SALT, i, 3), i % 3 ? C.rustOre : C.ore, SALT + 300 + i);
    }
    const bed = addHandcart(shape, 1.22, 1.38, YARD, SALT + 400);
    for (let i = 0; i < 5; i++) addRock(shape, bed.x0 + 0.1 + i * 0.08, bed.y1 + 0.05 + (i % 2) * 0.04, bed.z0 + 0.12 + (i % 3) * 0.05, 0.07, i % 2 ? C.rustOre : C.ore, SALT + 420 + i);
    addBasket(shape, 0.86, 1.68, YARD, 0.08, C.rustOre, SALT + 430);
    addBarrel(shape, 1.71, 1.2, YARD, 0.08, SALT + 440);
    if (level >= 1) addWindingFrame(shape);
    return shape.build();
  }

  /** Boulders piled into a crag round a dark core, some of them streaked with rust. */
  private addOutcrop(shape: ShapeBuilder): void {
    shape.addBox({ x0: 0.3, x1: 1.7, z0: 0.25, z1: 0.85, y0: 0, y1: 0.8 }, C.ore);
    BOULDERS.forEach(([x, y, z, r], i) => {
      const rock = new THREE.DodecahedronGeometry(r);
      rock.rotateY(hash2(SALT, i, 4) * 3).rotateX(hash2(SALT, i, 5)).scale(1, 1.15, 0.85).translate(x, y, z);
      const rusty = i % 4 === 2;
      shape.add(rock, shadeVariant(rusty ? C.rustOre : C.oreRock, SALT, i, 0.2), C.ore);
    });
  }

  /** The adit: a dark mouth in a leaning timber frame, planked at the sides, with a sleeper track out of it. */
  private addAdit(shape: ShapeBuilder): void {
    shape.addBox({ x0: 0.76, x1: 1.24, z0: 0.7, z1: 1.04, y0: 0, y1: 0.62 }, C.windowDark);
    let salt = SALT + 100;
    for (const [foot, head] of [[0.72, 0.78], [1.28, 1.22]]) {
      addHewnBeam(shape, [foot, 0, 1.06], [head, 0.68, 1.06], 0.1, salt++);
      addHewnBeam(shape, [foot, 0, 1.2], [head, 0.66, 1.2], 0.08, salt++);
    }
    addHewnBeam(shape, [0.64, 0.68, 1.06], [1.36, 0.7, 1.06], 0.11, salt++);
    addHewnBeam(shape, [0.67, 0.67, 1.2], [1.33, 0.69, 1.2], 0.09, salt++);
    for (let i = 0; i < 5; i++) shape.add(roughBox({ x0: 0.68 + i * 0.13, x1: 0.8 + i * 0.13, z0: 0.98, z1: 1.27, y0: 0.73, y1: 0.76 }, 0.012, salt++), C.oldBoard);
    for (let i = 0; i < 4; i++) addHewnBeam(shape, [0.84, YARD + 0.01, 1.1 + i * 0.13], [1.12, YARD + 0.01, 1.1 + i * 0.13], 0.035, salt++, C.logs);
    for (const x of [0.89, 1.07]) addHewnBeam(shape, [x, YARD + 0.04, 1.02], [x, YARD + 0.04, 1.58], 0.03, salt++);
  }

  /** A windlass over the shaft at the top of the crag: two forked posts, a drum with a rope, and a crank. */
  private addWindlass(shape: ShapeBuilder): void {
    let salt = SALT + 200;
    for (const x of [0.78, 1.24]) {
      for (const z of [0.34, 0.6]) addHewnBeam(shape, [x, 1.1, z], [x, 1.66, 0.47], 0.05, salt++);
    }
    addHewnBeam(shape, [0.68, 1.6, 0.47], [1.36, 1.6, 0.47], 0.08, salt++, C.logs);
    addHewnBeam(shape, [1.37, 1.48, 0.47], [1.37, 1.7, 0.47], 0.03, salt++);
    addHewnBeam(shape, [1.01, 1.3, 0.47], [1.01, 1.58, 0.47], 0.025, salt++, C.rope, C.rope);
  }
}
