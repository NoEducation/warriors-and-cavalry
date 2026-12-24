// The Quarry: a stepped rock face hewn into uneven blocks, with a pole scaffold and ladder against it, a timber crane
// lifting a block on a rope, a loaded handcart, cut stones, rubble and a basket of chippings in front.
import type * as THREE from 'three';
import { hash2 } from '../../sim/rng';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import type { ImprovableShape } from './building-shape';
import { addStoneHoist, addStoneSaws } from './improvements/quarry-works';
import { jitter, roughBox } from './rough-geometry';
import { addBasket } from './rough-props';
import { addHewnBeam } from './rough-timber';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS as C } from './shape-parts';
import { shadeVariant } from './shade-variant';
import { addHandcart, addLadder, addRock } from './yard-props';

/** The steps of the rock face, from the tall back wall (low z, away from the default camera) to the front. */
const STEPS: readonly BoxSpec[] = [
  { x0: 0.18, z0: 0.18, x1: 2.82, z1: 0.92, y0: 0, y1: 2.0 },
  { x0: 0.3, z0: 0.92, x1: 2.66, z1: 1.5, y0: 0, y1: 1.3 },
  { x0: 0.45, z0: 1.5, x1: 2.3, z1: 2.0, y0: 0, y1: 0.62 },
];
/** Blocks along each step and the height of a layer; `ragged` is how far tops and fronts wander. */
const FACE = { blocks: 6, layer: 0.36, ragged: 0.1, chip: 0.032 } as const;
/** Cut blocks lying in front of the face. */
const BLOCKS: readonly BoxSpec[] = [
  { x0: 0.35, z0: 2.25, x1: 0.82, z1: 2.62, y0: 0, y1: 0.32 },
  { x0: 0.88, z0: 2.4, x1: 1.2, z1: 2.74, y0: 0, y1: 0.27 },
  { x0: 0.45, z0: 2.29, x1: 0.77, z1: 2.55, y0: 0.31, y1: 0.55 },
  { x0: 2.42, z0: 1.72, x1: 2.74, z1: 2.02, y0: 0, y1: 0.27 },
];
const YARD = 0.03;
const SALT = 0x91d;

export class QuarryShape implements ImprovableShape {
  /** Creates a new Quarry model (see `ImprovableShape.build`). */
  public build(level = 0): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.Quarry];
    const shape = new ShapeBuilder().addFoundation(w, d, C.darkCutStone, YARD);
    STEPS.forEach((step, i) => this.addStep(shape, step, i));
    BLOCKS.forEach((block, i) => shape.add(roughBox(block, 0.03, SALT + 300 + i), shadeVariant(C.cutStone, SALT, 300 + i, 0.14), C.cutStone));
    this.addCrane(shape);
    this.addScaffold(shape);
    const bed = addHandcart(shape, 1.5, 2.3, YARD, SALT + 400);
    shape.add(roughBox({ x0: bed.x0 + 0.06, x1: bed.x1 - 0.1, z0: bed.z0 + 0.05, z1: bed.z1 - 0.05, y0: bed.y1, y1: bed.y1 + 0.17 }, 0.03, SALT + 420), C.cutStone);
    addBasket(shape, 1.28, 2.2, YARD, 0.09, C.darkCutStone, SALT + 430);
    for (let i = 0; i < 16; i++) {
      const [x, z] = [0.3 + 2.4 * hash2(SALT, i, 1), 2.06 + 0.7 * hash2(SALT, i, 2)];
      addRock(shape, x, YARD + 0.02, z, 0.035 + 0.045 * hash2(SALT, i, 3), i % 3 ? C.cutStone : C.darkCutStone, SALT + 440 + i);
    }
    if (level >= 1) addStoneHoist(shape);
    if (level >= 2) addStoneSaws(shape);
    return shape.build();
  }

  /** One step of the face: columns of hewn blocks whose fronts and tops wander, lighter where freshly cut. */
  private addStep(shape: ShapeBuilder, step: BoxSpec, index: number): void {
    const width = (step.x1 - step.x0) / FACE.blocks;
    const edge = (b: number): number => step.x0 + b * width + (b === 0 || b === FACE.blocks ? 0 : jitter(SALT + index, b + 40, width * 0.36));
    const layers = Math.max(2, Math.round(step.y1 / FACE.layer));
    const hidden = index < STEPS.length - 1 ? STEPS[index + 1].y1 - 0.25 : 0;
    for (let b = 0; b < FACE.blocks; b++) {
      const top = step.y1 + jitter(SALT + index, b, FACE.ragged);
      // Beds of rock break at different heights in each column.
      const bed = (k: number): number => (top * k) / layers + (k === 0 || k === layers ? 0 : jitter(SALT + index, b * 9 + k + 60, FACE.layer * 0.34));
      for (let k = 0; k < layers; k++) {
        const [y0, y1] = [bed(k), bed(k + 1)];
        // Blocks behind the next step show only at the ends of the face.
        if (y1 < hidden && b > 0 && b < FACE.blocks - 1) continue;
        const salt = SALT + index * 100 + b * 10 + k;
        const front = step.z1 - Math.abs(jitter(salt, 1, FACE.ragged));
        const box: BoxSpec = { x0: edge(b), x1: edge(b + 1), z0: step.z0, z1: front, y0, y1 };
        const base = hash2(salt, 2, 0) > 0.25 ? C.cutStone : C.darkCutStone;
        shape.add(roughBox(box, FACE.chip, salt), shadeVariant(base, SALT, salt, 0.16), base);
      }
    }
    shape.addBox({ ...step, x0: step.x0 + 0.07, x1: step.x1 - 0.07, z1: step.z1 - 0.13, y1: step.y1 - 0.13 }, C.darkCutStone);
  }

  /** The crane: a braced post with a jib and a windlass, a cut block hanging from its rope. */
  private addCrane(shape: ShapeBuilder): void {
    let salt = SALT + 500;
    const beam = (from: readonly [number, number, number], to: readonly [number, number, number], t: number): void => addHewnBeam(shape, from, to, t, salt++);
    beam([2.6, 0, 2.5], [2.6, 1.72, 2.5], 0.13);
    beam([2.74, 1.62, 2.5], [1.88, 1.7, 2.5], 0.1);
    beam([2.6, 1.12, 2.5], [2.18, 1.64, 2.5], 0.07);
    beam([2.6, 0.5, 2.5], [2.72, 0.02, 2.22], 0.06);
    beam([2.6, 0.5, 2.5], [2.3, 0.02, 2.5], 0.06);
    beam([2.48, 0.72, 2.32], [2.48, 0.72, 2.68], 0.1);
    beam([2.48, 0.6, 2.7], [2.48, 0.84, 2.7], 0.03);
    addHewnBeam(shape, [1.94, 1.0, 2.5], [1.94, 1.69, 2.5], 0.022, salt++, C.rope, C.rope);
    addHewnBeam(shape, [2.48, 0.76, 2.5], [2.56, 1.62, 2.5], 0.018, salt++, C.rope, C.rope);
    shape.add(roughBox({ x0: 1.82, x1: 2.06, z0: 2.39, z1: 2.61, y0: 0.8, y1: 1.02 }, 0.02, salt), C.cutStone);
  }

  /** Poles lashed into a scaffold against the back face, its plank walk, and a ladder up to it. */
  private addScaffold(shape: ShapeBuilder): void {
    let salt = SALT + 600;
    for (const x of [0.4, 1.02]) {
      addHewnBeam(shape, [x, 1.24, 1.24], [x, 2.22, 1.22], 0.05, salt++);
      addHewnBeam(shape, [x, 1.66, 0.86], [x, 1.66, 1.32], 0.045, salt++);
    }
    addHewnBeam(shape, [0.3, 1.7, 1.22], [1.14, 1.72, 1.22], 0.045, salt++);
    addHewnBeam(shape, [0.42, 1.3, 1.24], [1.0, 2.05, 1.24], 0.035, salt++);
    for (const z of [0.98, 1.1]) shape.add(roughBox({ x0: 0.3, x1: 1.14, z0: z, z1: z + 0.11, y0: 1.69, y1: 1.72 }, 0.01, salt++), C.oldWood);
    addLadder(shape, [1.3, 0.6, 1.86], [1.22, 1.5, 1.44], 0.19, salt);
  }
}
