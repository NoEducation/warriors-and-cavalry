// The Wall: courses of uneven stone on its open sides under a coping, with chipped battlements there and a clear walk
// between them, so a run of pieces reads as one crenellated wall. Its courses run on into the next piece's, and it is
// lean because walls are built by the hundred.
import type * as THREE from 'three';
import type { Facing } from '../../sim/facing';
import { ALL_SIDES } from './battlements';
import type { BuildingShape } from './building-shape';
import { addJoins, castleFoundation, WALL_SIZES, WALL_STONES, type WallJoins } from './castle-parts';
import { addWallWorks } from './improvements/castle-works';
import { addRoughParapet } from './rough-battlements';
import { addMasonry } from './rough-masonry';
import { ShapeBuilder } from './shape-builder';
import { SHAPE_COLORS } from './shape-parts';

/** Thickness of the coping band under the walk. */
const COPING = 0.07;
const SALT = 0x6a1;

export class WallShape implements BuildingShape {
  /**
   * Creates a new Wall model (see `BuildingShape.build`); it fills the tile with no margin, reaches past it where
   * `joins` says, to meet a Tower, and has stonework and battlements on `parapets` (by default all round, as a lone piece),
   * with what `level` improvements have added there.
   */
  public build(joins: WallJoins = {}, parapets: readonly Facing[] = ALL_SIDES, level = 0): THREE.Mesh {
    const { walkHeight } = WALL_SIZES;
    const inset = (side: Facing): number => (parapets.includes(side) ? WALL_STONES.proud : 0);
    const core = { x0: inset('west'), x1: 1 - inset('east'), z0: inset('north'), z1: 1 - inset('south'), y0: 0, y1: walkHeight - COPING };
    const shape = new ShapeBuilder().addBox(castleFoundation(0, 0, 1, 1), SHAPE_COLORS.foundation);
    shape.addBox(core, SHAPE_COLORS.mortar);
    if (parapets.length > 0) addMasonry(shape, core, { ...WALL_STONES, salt: SALT, faces: parapets, mortar: false, seamless: true });
    shape.addBox({ x0: 0, z0: 0, x1: 1, z1: 1, y0: walkHeight - COPING, y1: walkHeight }, SHAPE_COLORS.dressedStone, SHAPE_COLORS.stone);
    addRoughParapet(shape, { x0: 0, z0: 0, x1: 1, z1: 1 }, parapets, walkHeight, SALT + 900, true);
    addWallWorks(shape, core, parapets, level);
    addJoins(shape, joins);
    return shape.build();
  }
}
