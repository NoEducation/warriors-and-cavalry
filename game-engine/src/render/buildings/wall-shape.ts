// The walls soldiers stand on: courses of uneven stone on their open sides under a coping, with chipped battlements there
// and a clear walk between them, so a run of pieces reads as one wall. The courses run on into the next piece's, and they
// are lean because walls are built by the hundred. The low wall has only a breastwork; the great wall stands on a sloped
// foot under a band of dressed stone.
import type * as THREE from 'three';
import type { Facing } from '../../sim/facing';
import { ObjectKind } from '../../sim/object-kind';
import { walkLift } from '../../sim/stand-height';
import type { WallKind } from '../../sim/wall-kind';
import { ALL_SIDES } from './battlements';
import type { BuildingShape } from './building-shape';
import { addJoins, castleFoundation, WALL_STONES, type WallJoins } from './castle-parts';
import { addBand, addWallWorks } from './improvements/castle-works';
import { addBreastwork, addRoughParapet } from './rough-battlements';
import { faceFrame } from './rough-geometry';
import { addMasonry } from './rough-masonry';
import { ShapeBuilder } from './shape-builder';
import { SHAPE_COLORS } from './shape-parts';

/** Thickness of the coping band under the walk. */
const COPING = 0.07;
const SALT = 0x6a1;
/**
 * The great wall stands back from the tile's edge on its open sides, by `inset`, to leave room for its sloped foot; a band of
 * dressed stone carries its battlements out to the edge.
 */
const GREAT = { inset: 0.17, batter: { height: 0.7, spread: 0.12 }, band: { height: 0.14, below: 0.02, out: 0.15 } } as const;

export class WallShape implements BuildingShape {
  /** Shapes walls of `kind`. */
  public constructor(private readonly kind: WallKind = ObjectKind.Wall) {}

  /**
   * Creates a new wall model (see `BuildingShape.build`); it fills the tile with no margin, reaches past it where
   * `joins` says, to meet a Tower, and has stonework and battlements on `parapets` (by default all round, as a lone piece),
   * with what `level` improvements have added there. On `steps`, where a lower wall goes on, it has stonework alone.
   */
  public build(joins: WallJoins = {}, parapets: readonly Facing[] = ALL_SIDES, level = 0, steps: readonly Facing[] = []): THREE.Mesh {
    const walkHeight = walkLift(this.kind, 0, 0);
    const great = this.kind === ObjectKind.GreatWall;
    const faces = [...parapets, ...steps];
    const inset = (side: Facing): number => (great && parapets.includes(side) ? GREAT.inset : faces.includes(side) ? WALL_STONES.proud : 0);
    const core = { x0: inset('west'), x1: 1 - inset('east'), z0: inset('north'), z1: 1 - inset('south'), y0: 0, y1: walkHeight - COPING };
    const shape = new ShapeBuilder().addBox(castleFoundation(0, 0, 1, 1), SHAPE_COLORS.foundation);
    shape.addBox(core, SHAPE_COLORS.mortar);
    const stones = { ...WALL_STONES, salt: SALT, mortar: false, seamless: true };
    if (faces.length > 0) addMasonry(shape, core, { ...stones, faces, ...(great ? { batter: GREAT.batter } : {}) });
    shape.addBox({ x0: 0, z0: 0, x1: 1, z1: 1, y0: walkHeight - COPING, y1: walkHeight }, SHAPE_COLORS.dressedStone, SHAPE_COLORS.stone);
    const area = { x0: 0, z0: 0, x1: 1, z1: 1 };
    if (this.kind === ObjectKind.LowWall) addBreastwork(shape, area, parapets, walkHeight, SALT + 900);
    else addRoughParapet(shape, area, parapets, walkHeight, SALT + 900, true);
    if (great) this.addGreatBand(shape, core, parapets);
    addWallWorks(shape, core, parapets, level);
    addJoins(shape, joins, 1, walkHeight);
    return shape.build();
  }

  /** The band of dressed stone that carries the great wall's battlements. */
  private addGreatBand(shape: ShapeBuilder, core: Parameters<typeof faceFrame>[0], sides: readonly Facing[]): void {
    const { height, below, out } = GREAT.band;
    sides.forEach((side, i) => addBand(shape, faceFrame(core, side), core.y1 - below - height, core.y1 - below, out, 3, SHAPE_COLORS.dressedStone, SALT + 700 + i * 10));
  }
}
