// The Stairs: a flight of worn stone steps filling its tile, rising from the ground to the wall walk on the side it
// faces, with rubble sides.
import type * as THREE from 'three';
import type { Facing } from '../../sim/facing';
import type { BuildingShape } from './building-shape';
import { castleFoundation, WALL_SIZES } from './castle-parts';
import { jitter, roughBox } from './rough-geometry';
import { addMasonry } from './rough-masonry';
import { shadeVariant } from './shade-variant';
import { ShapeBuilder } from './shape-builder';
import { SHAPE_COLORS } from './shape-parts';

/** The side of its tile a flight of stairs climbs toward: the side its wall stands on. */
export type StairsFacing = Facing;

/** Stairs sizes, in world units: `tread` is the thickness of the slab on each step, `side` how far the rubble stands out. */
const STAIRS_SIZES = { steps: 6, tread: 0.075, side: 0.035 } as const;
const SALT = 0x5a3;

/** Turn about the tile's centre that takes a flight climbing north (toward -z) to one climbing toward the facing. */
const TURN: Record<StairsFacing, number> = { north: 0, west: Math.PI / 2, east: -Math.PI / 2, south: Math.PI };

export class StairsShape implements BuildingShape {
  /** Creates a new Stairs model (see `BuildingShape.build`) climbing toward `facing` (north when left out) up to `rise`. */
  public build(facing: StairsFacing = 'north', rise: number = WALL_SIZES.walkHeight): THREE.Mesh {
    const { steps, tread, side } = STAIRS_SIZES;
    const shape = new ShapeBuilder().addBox(castleFoundation(0, 0, 1, 1), SHAPE_COLORS.foundation);
    for (let i = 0; i < steps; i++) {
      // Step i runs from the back of the tile (z = 1) toward the wall (z = 0), each one higher.
      const [z0, z1] = [1 - (i + 1) / steps, 1 - i / steps];
      const top = (rise * (i + 1)) / steps;
      const riser = { x0: side, x1: 1 - side, z0, z1: z1 - 0.02, y0: 0, y1: top - tread };
      shape.addBox(riser, SHAPE_COLORS.rubble, SHAPE_COLORS.stone);
      addMasonry(shape, riser, { salt: SALT + i * 50, courseHeight: 0.2, stoneLength: 0.2, proud: side, faces: ['east', 'west'], mortar: false });
      const split = 0.5 + jitter(SALT, i, 0.25);
      for (const [k, [x0, x1]] of [[0, split], [split, 1]].entries()) {
        const slab = { x0, x1, z0, z1, y0: top - tread, y1: top };
        shape.add(roughBox(slab, 0.018, SALT + i * 2 + k), shadeVariant(SHAPE_COLORS.dressedStone, SALT, i * 2 + k, 0.16), SHAPE_COLORS.rubble);
      }
    }
    const mesh = shape.build();
    mesh.geometry.translate(-0.5, 0, -0.5).rotateY(TURN[facing]).translate(0.5, 0, 0.5);
    return mesh;
  }
}
