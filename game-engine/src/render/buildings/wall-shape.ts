// The Wall: a stone block filling its tile, in a dark plinth course, two shaded stone courses and a coping band under
// the walk, with battlements (a string course, a breastwork and capped merlons) on its open sides only, so a run of
// pieces reads as one crenellated wall with a clear walk along it. Flush with the tile so neighbours join, and lean
// because walls are built by the hundred.
import type * as THREE from 'three';
import type { BuildingShape } from './building-shape';
import type { Facing } from '../../sim/facing';
import { addBattlements, ALL_SIDES } from './battlements';
import { addJoins, castleFoundation, WALL_SIZES, type WallJoins } from './castle-parts';
import { ShapeBuilder } from './shape-builder';
import { FOUNDATION_LIFT, SHAPE_COLORS } from './shape-parts';

/** Tops of the plinth course and bottom of the coping band, in world units above the floor. */
const PLINTH_TOP = 0.3;
const COPING = 0.08;
const COURSE_SALT = 0x6a1;

export class WallShape implements BuildingShape {
  /**
   * Creates a new Wall model (see `BuildingShape.build`); it fills the tile with no margin, reaches past it where
   * `joins` says, to meet a Tower, and has battlements on `parapets` (by default all round, as a lone piece).
   */
  public build(joins: WallJoins = {}, parapets: readonly Facing[] = ALL_SIDES): THREE.Mesh {
    const { walkHeight } = WALL_SIZES;
    const tile = { x0: 0, z0: 0, x1: 1, z1: 1 };
    const shape = new ShapeBuilder().addBox(castleFoundation(0, 0, 1, 1), SHAPE_COLORS.foundation);
    shape.addBox({ ...tile, y0: FOUNDATION_LIFT, y1: PLINTH_TOP }, SHAPE_COLORS.darkStone);
    shape.addCourses({ ...tile, y0: PLINTH_TOP, y1: walkHeight - COPING }, SHAPE_COLORS.stone, 2, COURSE_SALT);
    shape.addBox({ ...tile, y0: walkHeight - COPING, y1: walkHeight }, SHAPE_COLORS.darkStone);
    addBattlements(shape, parapets, walkHeight);
    addJoins(shape, joins);
    return shape.build();
  }
}
