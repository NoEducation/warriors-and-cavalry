// The Wheat farm: a field of bare earth inside a woven hurdle fence with a gate gap at the front, watched by a ragged
// scarecrow, with corn sheaves and a basket along its edge. The crop on it is drawn by `FarmCrops`.
import * as THREE from 'three';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import type { BuildingShape } from './building-shape';
import { facetGeometry, jitter, type Vec3 } from './rough-geometry';
import { addBasket } from './rough-props';
import { addHewnBeam } from './rough-timber';
import { ShapeBuilder } from './shape-builder';
import { SHAPE_COLORS as C } from './shape-parts';
import { shadeVariant } from './shade-variant';
import { addStake } from './yard-props';

/** The fence: how far in from the footprint's edge it stands, stakes to a side, rods up it and their thickness. */
const FENCE = { inset: 0.22, stakes: 12, radius: 0.032, height: 0.46, rods: 4, rod: 0.05, weave: 0.022 } as const;
/** The gap in the front fence, in stake-to-stake spans counted from the west. */
const GATE_SPANS: readonly number[] = [5];
/** The scarecrow's spot inside the field's back corner, away from the camera. */
const SCARECROW = { x: 3.0, z: 1.0 } as const;
const SALT = 0x3f7;

export class WheatFarmShape implements BuildingShape {
  /** Height of the soil's top above the floor; the crop stands on it. */
  public static readonly soilTop = 0.05;
  /** Distance of the crop's edges from the footprint's edges, inside the fence. */
  public static readonly fieldInset = 0.4;

  /** Creates a new Wheat farm model (see `BuildingShape.build`). */
  public build(): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.WheatFarm];
    const shape = new ShapeBuilder().addFoundation(w, d, C.bareEarth, WheatFarmShape.soilTop);
    const [a, bx, bz] = [FENCE.inset, w - FENCE.inset, d - FENCE.inset];
    this.addFence(shape, [a, a], [bx, a], [], SALT);
    this.addFence(shape, [a, a], [a, bz], [], SALT + 200);
    this.addFence(shape, [bx, a], [bx, bz], [], SALT + 400);
    this.addFence(shape, [a, bz], [bx, bz], GATE_SPANS, SALT + 600);
    this.addScarecrow(shape);
    for (const [i, [x, z]] of [[0.34, 3.5], [0.34, 3.32], [0.35, 3.14]].entries()) this.addSheaf(shape, x, z, SALT + 900 + i);
    addBasket(shape, 3.66, 3.45, WheatFarmShape.soilTop, 0.085, C.cropGold, SALT + 950);
    return shape.build();
  }

  /** A hurdle from `from` to `to` (x, z): uneven stakes with rods woven in and out of them, open at `gaps`. */
  private addFence(shape: ShapeBuilder, from: readonly [number, number], to: readonly [number, number], gaps: readonly number[], salt: number): void {
    const { stakes, radius, height, rods, rod, weave } = FENCE;
    const at = (i: number): readonly [number, number] => [from[0] + ((to[0] - from[0]) * i) / (stakes - 1), from[1] + ((to[1] - from[1]) * i) / (stakes - 1)];
    const across: readonly [number, number] = from[1] === to[1] ? [0, 1] : [1, 0];
    for (let i = 0; i < stakes; i++) {
      const byGate = gaps.includes(i) || gaps.includes(i - 1);
      addStake(shape, ...at(i), 0, height + (byGate ? 0.2 : jitter(salt, i, 0.07)), byGate ? radius * 1.5 : radius, salt + i, false);
    }
    for (let i = 0; i + 1 < stakes; i++) {
      if (gaps.includes(i)) continue;
      for (let k = 0; k < rods; k++) {
        const point = (n: number, side: number, y: number): Vec3 => {
          const out = weave * ((n + k) % 2 === 0 ? 1 : -1) + side * 0.012;
          return [at(n)[0] + across[0] * out, y + jitter(salt + k, n, 0.012), at(n)[1] + across[1] * out];
        };
        const y = 0.09 + k * 0.085;
        const strip = [-1, 1].map((side) => ({
          corners: [point(i, side, y), point(i + 1, side, y), point(i + 1, side, y + rod), point(i, side, y + rod)], behind: point(i, -side * 9, y),
        }));
        const top = { corners: [point(i, -1, y + rod), point(i + 1, -1, y + rod), point(i + 1, 1, y + rod), point(i, 1, y + rod)], behind: point(i, 0, y - 1) };
        shape.add(facetGeometry([...strip, top]), shadeVariant(C.wattle, salt, i * rods + k, 0.28), C.oldWood);
      }
    }
  }

  /** A scarecrow: a leaning cross of poles in a torn shirt, with a sack head and an old hat. */
  private addScarecrow(shape: ShapeBuilder): void {
    const { x, z } = SCARECROW;
    addHewnBeam(shape, [x, 0, z], [x + 0.04, 0.95, z], 0.05, SALT + 800);
    addHewnBeam(shape, [x - 0.3, 0.69, z], [x + 0.34, 0.77, z], 0.04, SALT + 801);
    shape.add(new THREE.CylinderGeometry(0.1, 0.17, 0.36, 7).scale(1, 1, 0.6).translate(x + 0.02, 0.6, z), C.banner);
    for (const side of [-1, 1]) {
      const sleeve = new THREE.CylinderGeometry(0.045, 0.07, 0.2, 5).rotateZ(side * 1.5);
      shape.add(sleeve.translate(x + 0.02 + side * 0.18, 0.72 + side * 0.03, z), C.banner);
    }
    shape.add(new THREE.IcosahedronGeometry(0.095).translate(x + 0.04, 0.9, z), C.rope);
    shape.add(new THREE.CylinderGeometry(0.15, 0.16, 0.02, 8).translate(x + 0.04, 0.96, z), C.hutRoof);
    shape.add(new THREE.ConeGeometry(0.085, 0.13, 7).translate(x + 0.04, 1.03, z), C.hutRoof);
  }

  /** A sheaf of cut corn tied at the waist, standing on the field's edge. */
  private addSheaf(shape: ShapeBuilder, x: number, z: number, salt: number): void {
    const y = WheatFarmShape.soilTop;
    const color = shadeVariant(C.cropGold, salt, 0, 0.15);
    shape.add(new THREE.CylinderGeometry(0.035, 0.07, 0.17, 7, 1, true).translate(x, y + 0.085, z), color, C.straw);
    shape.add(new THREE.CylinderGeometry(0.085, 0.035, 0.15, 7).translate(x, y + 0.24, z), color, C.straw);
    shape.add(new THREE.CylinderGeometry(0.041, 0.041, 0.025, 7, 1, true).translate(x, y + 0.17, z), C.rope);
  }
}
