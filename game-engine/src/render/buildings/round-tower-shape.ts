// The Round Tower: a great drum of uneven stone on a sloped base over its 2 x 2 footprint, with an arched door, arrow
// loops all round, a crown carried out on stone corbels, and battlements round a boarded top.
import type * as THREE from 'three';
import { STAND_HEIGHTS } from '../../sim/stand-height';
import { BATTLEMENT_SIZES } from './battlements';
import type { ImprovableShape } from './building-shape';
import type { FaceSpot } from './detail-parts';
import { addRoundTowerWorks } from './improvements/round-tower-works';
import { facetGeometry, jitter, type Vec3 } from './rough-geometry';
import { addLoop, addRoundArch } from './rough-openings';
import { addRing, addRoundMasonry, type RoundAxis, type RoundHole } from './rough-round';
import { shadeVariant } from './shade-variant';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, FOUNDATION_DEPTH, SHAPE_COLORS } from './shape-parts';

/** Round tower sizes, in world units. */
const SIZES = {
  /** The drum, and the outside of the crown on its corbels. */
  shaft: 0.8,
  crown: 0.96,
  corbelFoot: 2.08,
  bandBottom: STAND_HEIGHTS.towerTop - 0.12,
  top: STAND_HEIGHTS.towerTop,
  proud: 0.045,
  boardWidth: 0.17,
} as const;
const SALT = 0x8c5;
/** The middle of the 2 x 2 footprint. */
const AXIS: RoundAxis = { x: 1, z: 1 };

/** How far the drum's side stands back from the footprint edge where a wall beside it ends: a wall reaches this far in. */
export const ROUND_TOWER_WALL_GAP = 0.62;
/** The same for a thin wall, which meets the drum with its narrow end. */
export const ROUND_TOWER_ARM_GAP = 0.42;
/** How far from the middle of the tower's top soldiers can stand, inside its battlements. */
export const ROUND_TOWER_WALK = SIZES.crown - BATTLEMENT_SIZES.thickness - 0.06;

/** An arrow loop: which way it looks, and its foot. */
interface Loop {
  readonly angle: number;
  readonly bottom: number;
}

export class RoundTowerShape implements ImprovableShape {
  /** Creates a new Round Tower model (see `ImprovableShape.build`). */
  public build(level = 0): THREE.Mesh {
    const { shaft: r, crown, corbelFoot, bandBottom, top, proud } = SIZES;
    const shape = new ShapeBuilder();
    addRing(shape, AXIS, { y0: -FOUNDATION_DEPTH, y1: 0.02, inner: [0.5, 0.5], outer: [0.93, 0.93] }, 16, SHAPE_COLORS.mud, SALT + 50, 0);
    // Doors and loops are cut in flat faces: this box touches the drum on its south side, and is turned about its axis.
    const face: BoxSpec = { x0: 0, x1: 2, z0: 0, z1: AXIS.z + r - 0.01, y0: 0, y1: bandBottom };
    const door: FaceSpot = { wall: { ...face, z1: face.z1 + 0.05 }, face: 'south', along: AXIS.x, bottom: 0.14, width: 0.38, height: 0.74 };
    const loops = this.loops();
    const holes: RoundHole[] = [
      { angle: 0, half: 0.31, bottom: door.bottom, top: door.bottom + door.height + 0.05 },
      ...loops.map(({ angle, bottom }) => ({ angle, half: 0.12, bottom, top: bottom + 0.38 })),
    ];
    addRoundMasonry(shape, AXIS, {
      salt: SALT, radius: r, height: bandBottom, courseHeight: 0.25, stones: 14, proud, batter: { height: 0.6, spread: 0.13 }, holes,
    });
    addRoundArch(shape, door, proud + 0.012, SALT + 2000, 'door');
    shape.addBox({ x0: 0.73, x1: 1.27, z0: AXIS.z + r, z1: 1.99, y0: 0, y1: 0.12 }, SHAPE_COLORS.dressedStone);
    loops.forEach(({ angle, bottom }, i) => shape.turned(angle, () => {
      addLoop(shape, { wall: face, face: 'south', along: AXIS.x, bottom, width: 0.075, height: 0.38 }, proud + 0.012, SALT + 1000 + i * 100);
    }, AXIS.x));
    addRing(shape, AXIS, { y0: 1.16, y1: 1.25, inner: [r - 0.05, r - 0.05], outer: [r + 0.075, r + 0.075] }, 18, SHAPE_COLORS.dressedStone, SALT + 2500);
    // The corbels, wide apart, lean out to carry the crown.
    addRing(shape, AXIS, { y0: corbelFoot, y1: bandBottom, inner: [r - 0.05, r - 0.05], outer: [r + 0.05, crown - 0.01] }, 20, SHAPE_COLORS.dressedStone, SALT + 2600, 0.45);
    addRing(shape, AXIS, { y0: bandBottom, y1: top - 0.01, inner: [0.5, 0.5], outer: [crown + 0.02, crown + 0.02] }, 18, SHAPE_COLORS.dressedStone, SALT + 3000);
    this.addBoards(shape);
    this.addBattlements(shape);
    addRoundTowerWorks(shape, AXIS, { shaft: r, crown, top: top + BATTLEMENT_SIZES.breastwork + BATTLEMENT_SIZES.merlonHeight + BATTLEMENT_SIZES.cap }, level);
    return shape.build();
  }

  /** Low loops on the three sides without the door, and a ring of high ones between the sides. */
  private loops(): Loop[] {
    const low = [1, 2, 3].map((side) => ({ angle: (side * Math.PI) / 2, bottom: 0.72 }));
    const high = [0, 1, 2, 3].map((side) => ({ angle: (side * Math.PI) / 2 + Math.PI / 8, bottom: 1.4 }));
    return [...low, ...high];
  }

  /** The boarded top: planks along x, each as long as the round of the walk allows. */
  private addBoards(shape: ShapeBuilder): void {
    const { crown, top, boardWidth } = SIZES;
    const radius = crown - BATTLEMENT_SIZES.thickness / 2;
    const count = Math.round((2 * radius) / boardWidth);
    const width = (2 * radius) / count;
    const chord = (z: number): number => Math.sqrt(Math.max(0, radius ** 2 - z ** 2));
    for (let i = 0; i < count; i++) {
      const [n, s] = [-radius + i * width + 0.006, -radius + (i + 1) * width - 0.006];
      const at = (x: number, z: number): Vec3 => [AXIS.x + x, top, AXIS.z + z];
      const board = facetGeometry([{ corners: [at(-chord(n), n), at(chord(n), n), at(chord(s), s), at(-chord(s), s)], behind: [AXIS.x, 0, AXIS.z] }]);
      shape.add(board, shadeVariant(SHAPE_COLORS.oldWood, SALT + 3100, i, 0.22));
    }
  }

  /** The walls' battlements bent into a ring: a breastwork, and capped merlons on it. */
  private addBattlements(shape: ShapeBuilder): void {
    const { crown, top } = SIZES;
    const { thickness, breastwork, merlonHeight, cap, overhang: o } = BATTLEMENT_SIZES;
    const inner = crown - thickness;
    const [sill, head] = [top + breastwork, top + breastwork + merlonHeight];
    const walls = { backed: true, inner: [inner, inner], outer: [crown, crown] } as const;
    const caps = { backed: true, inner: [inner - o, inner - o], outer: [crown + o, crown + o] } as const;
    const wear = 1 + jitter(SALT, 1, 0.1);
    addRing(shape, AXIS, { ...walls, y0: top - 0.02, y1: sill }, 20, SHAPE_COLORS.rubble, SALT + 3200);
    addRing(shape, AXIS, { ...walls, y0: sill - 0.01, y1: sill + (merlonHeight / 2) * wear }, 10, SHAPE_COLORS.rubble, SALT + 3300, 0.42);
    addRing(shape, AXIS, { ...walls, y0: sill + (merlonHeight / 2) * wear, y1: head }, 10, SHAPE_COLORS.rubble, SALT + 3400, 0.42);
    addRing(shape, AXIS, { ...caps, y0: head - 0.01, y1: head + cap }, 10, SHAPE_COLORS.dressedStone, SALT + 3500, 0.34);
  }
}
