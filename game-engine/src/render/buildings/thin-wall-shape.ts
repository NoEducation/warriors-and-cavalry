// The thin wall: a narrow run of rubble under a ridge of capstones, from the middle of its tile to each neighbour it
// meets, with grass on both sides. Nobody can stand on it.
import type * as THREE from 'three';
import type { WallArm } from '../piece-fit';
import { roughBox } from './rough-geometry';
import { addMasonry } from './rough-masonry';
import { shadeVariant } from './shade-variant';
import { ShapeBuilder } from './shape-builder';
import { FOUNDATION_DEPTH, SHAPE_COLORS } from './shape-parts';

/** Sizes in world units; frozen, tune by editing the source. */
export const THIN_WALL_SIZES = Object.freeze({ height: 0.95, halfWidth: 0.11, cap: 0.08, overhang: 0.035, post: 0.17, postRise: 0.1 });

const STONES = { courseHeight: 0.24, stoneLength: 0.34, proud: 0.035 } as const;
const SALT = 0x7c1;
const ACROSS: readonly WallArm[] = Object.freeze([{ dx: 1, dy: 0, reach: 0 }, { dx: -1, dy: 0, reach: 0 }]);

export class ThinWallShape {
  /** Creates a new thin wall model running along `arms` (west to east when left out); where they meet at an angle or end, a post stands. */
  public build(arms: readonly WallArm[] = ACROSS): THREE.Mesh {
    const shape = new ShapeBuilder();
    arms.forEach((arm, i) => {
      const half = arm.dx !== 0 && arm.dy !== 0 ? Math.SQRT1_2 : 0.5;
      shape.turned(Math.atan2(-arm.dy, arm.dx), () => this.addRun(shape, 0.5 + half + arm.reach, SALT + i * 40));
    });
    if (!isStraight(arms)) this.addPost(shape);
    return shape.build();
  }

  /** A run east from the middle of the tile to `x1`. */
  private addRun(shape: ShapeBuilder, x1: number, salt: number): void {
    const { height, halfWidth: w, cap, overhang } = THIN_WALL_SIZES;
    const inner = w - STONES.proud;
    const core = { x0: 0.5, x1, z0: 0.5 - inner, z1: 0.5 + inner, y0: 0, y1: height - cap };
    shape.addBox({ ...core, z0: 0.5 - w, z1: 0.5 + w, y0: -FOUNDATION_DEPTH, y1: 0 }, SHAPE_COLORS.foundation);
    shape.addBox(core, SHAPE_COLORS.mortar);
    addMasonry(shape, core, { ...STONES, salt, faces: ['north', 'south'], mortar: false });
    const middle = (0.5 + x1) / 2;
    for (const [k, [a, b]] of [[0.5, middle], [middle, x1]].entries()) {
      const stone = { x0: a, x1: b, z0: 0.5 - w - overhang, z1: 0.5 + w + overhang, y0: height - cap, y1: height };
      shape.add(roughBox(stone, 0.016, salt + 20 + k), shadeVariant(SHAPE_COLORS.dressedStone, salt, k, 0.17), SHAPE_COLORS.rubble);
    }
  }

  private addPost(shape: ShapeBuilder): void {
    const { height, post, postRise, cap, overhang } = THIN_WALL_SIZES;
    const box = (r: number, y0: number, y1: number) => ({ x0: 0.5 - r, x1: 0.5 + r, z0: 0.5 - r, z1: 0.5 + r, y0, y1 });
    const top = height + postRise;
    const core = box(post - STONES.proud, 0, top - cap);
    shape.addBox(box(post, -FOUNDATION_DEPTH, 0), SHAPE_COLORS.foundation);
    shape.addBox(core, SHAPE_COLORS.mortar);
    addMasonry(shape, core, { ...STONES, salt: SALT + 500, mortar: false });
    shape.add(roughBox(box(post + overhang, top - cap, top), 0.02, SALT + 600), SHAPE_COLORS.dressedStone, SHAPE_COLORS.rubble);
  }
}

/** True when `arms` are one line through the tile. */
function isStraight(arms: readonly WallArm[]): boolean {
  return arms.length === 2 && arms[0].dx === -arms[1].dx && arms[0].dy === -arms[1].dy;
}
