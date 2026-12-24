// The Tower: a tall square tower of uneven stone on a sloped base over its 2 x 2 footprint, with an arched door, arrow
// loops, a timber fighting gallery hung under the crown on struts, and the walls' battlements round a boarded top.
import type * as THREE from 'three';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import { STAND_HEIGHTS } from '../../sim/stand-height';
import { ALL_SIDES, BATTLEMENT_SIZES } from './battlements';
import type { ImprovableShape } from './building-shape';
import { castleFoundation } from './castle-parts';
import type { FaceSpot, WallFace } from './detail-parts';
import { addTowerWorks } from './improvements/castle-works';
import { addBoardWalk, addRoughParapet, addStringCourse } from './rough-battlements';
import { facetGeometry, faceFrame, jitter } from './rough-geometry';
import { addMasonry } from './rough-masonry';
import { addLoop, addRoundArch, openingHole, rect, slab } from './rough-openings';
import { addHewnBeam } from './rough-timber';
import { shadeVariant } from './shade-variant';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** Tower sizes, in world units. */
const TOWER_SIZES = {
  /** Gap between the parapet and the footprint edge. */
  margin: 0.1,
  /** How far the shaft is set back under the crown. */
  shaftInset: 0.1,
  /** Bottom of the stone band under the parapet; its top is the walk. */
  bandBottom: STAND_HEIGHTS.towerTop - 0.12,
  bandTop: STAND_HEIGHTS.towerTop,
  /** The gallery: its foot, how far it stands out of the shaft, and its boards' width. */
  galleryFoot: 1.98,
  galleryReach: 0.16,
  boardWidth: 0.19,
} as const;
const SALT = 0x7b1;
const PROUD = 0.045;

/** How far the tower's shaft stands back from its footprint edge: the strip a wall beside it reaches across. */
export const TOWER_WALL_GAP = TOWER_SIZES.margin + TOWER_SIZES.shaftInset;

/** Height above the floor of the parapet top a walker on the tower stands on. */
export const TOWER_TOP = TOWER_SIZES.bandTop;

export class TowerShape implements ImprovableShape {
  /** Creates a new Tower model (see `ImprovableShape.build`). */
  public build(level = 0): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.Tower];
    const { margin: m, bandBottom, bandTop } = TOWER_SIZES;
    const s = TOWER_WALL_GAP;
    const shape = new ShapeBuilder().addBox(castleFoundation(m, m, w - m, d - m), SHAPE_COLORS.mud);
    const shaft: BoxSpec = { x0: s, z0: s, x1: w - s, z1: d - s, y0: 0, y1: bandBottom };
    const door: FaceSpot = { wall: shaft, face: 'south', along: w / 2, bottom: 0.14, width: 0.38, height: 0.74 };
    const loops = this.loops(shaft, w);
    addMasonry(shape, { ...shaft, y1: TOWER_SIZES.galleryFoot + 0.05 }, {
      salt: SALT, courseHeight: 0.26, stoneLength: 0.42, proud: PROUD, batter: { height: 0.55, spread: 0.1 }, holes: [door, ...loops].map(openingHole),
    });
    loops.forEach((at, i) => addLoop(shape, at, PROUD + 0.012, SALT + 1000 + i * 100));
    addRoundArch(shape, door, PROUD + 0.012, SALT + 2000, 'door');
    shape.addBox({ x0: w / 2 - 0.27, x1: w / 2 + 0.27, z0: d - s, z1: d - 0.03, y0: 0, y1: 0.12 }, SHAPE_COLORS.dressedStone);
    this.addGallery(shape, shaft);
    const crown = { x0: m + 0.03, z0: m + 0.03, x1: w - m - 0.03, z1: d - m - 0.03 };
    shape.addBox({ ...crown, y0: bandBottom, y1: bandTop - 0.05 }, SHAPE_COLORS.mortar);
    addStringCourse(shape, { ...crown, y0: bandBottom, y1: bandTop }, 0.03, SALT + 3000);
    addBoardWalk(shape, crown, bandTop, SALT + 3100);
    addRoughParapet(shape, { x0: m, z0: m, x1: w - m, z1: d - m }, ALL_SIDES, bandTop, SALT + 3200);
    addTowerWorks(shape, shaft, { x0: m, z0: m, x1: w - m, z1: d - m }, bandTop + BATTLEMENT_SIZES.breastwork, level);
    return shape.build();
  }

  /** Two arrow loops on each face, staggered; the front's lower one gives way to the door. */
  private loops(shaft: BoxSpec, w: number): FaceSpot[] {
    const at = (face: WallFace, along: number, bottom: number): FaceSpot => ({ wall: shaft, face, along, bottom, width: 0.075, height: 0.38 });
    return ALL_SIDES.flatMap((face) => [
      ...(face === 'south' ? [] : [at(face, w / 2 - 0.25, 0.72)]),
      at(face, w / 2 + 0.25, 1.32),
    ]);
  }

  /** The timber gallery round the shaft: uneven boards with shooting gaps over a dark hollow, a plank lid and struts. */
  private addGallery(shape: ShapeBuilder, shaft: BoxSpec): void {
    const { galleryFoot: y0, bandBottom: y1, galleryReach: out, boardWidth } = TOWER_SIZES;
    const hollow = out - 0.04;
    const box: BoxSpec = { x0: shaft.x0 - hollow, x1: shaft.x1 + hollow, z0: shaft.z0 - hollow, z1: shaft.z1 + hollow, y0, y1 };
    shape.addBox(box, SHAPE_COLORS.windowDark);
    ALL_SIDES.forEach((face, f) => {
      const frame = faceFrame(box, face);
      const count = Math.round((frame.to - frame.from) / boardWidth);
      const step = (frame.to - frame.from) / count;
      const salt = SALT + 4000 + f * 60;
      for (let i = 0; i < count; i++) {
        const [a, b] = [frame.from + i * step + 0.004, frame.from + (i + 1) * step - 0.004];
        const foot = y0 - 0.03 - Math.abs(jitter(salt, i, 0.03));
        // Every third board stops short, leaving a gap to shoot through.
        const top = i % 3 === 1 ? y1 - 0.17 : y1 + jitter(salt, i + 20, 0.012);
        shape.add(facetGeometry(slab(frame, rect(a, b, foot, top), 0.028 + jitter(salt, i + 40, 0.006))), shadeVariant(SHAPE_COLORS.oldWood, salt, i, 0.22));
      }
      addHewnBeam(shape, frame.point(frame.from - 0.02, y1 - 0.02, 0.02), frame.point(frame.to + 0.02, y1 - 0.02, 0.02), 0.05, salt + 1);
      for (const share of [0.14, 0.5, 0.86]) {
        const a = frame.from + share * (frame.to - frame.from);
        addHewnBeam(shape, frame.point(a, y0 - 0.32, -hollow + PROUD), frame.point(a, y0, -0.01), 0.06, salt + 10 + Math.round(share * 10));
      }
    });
  }
}
