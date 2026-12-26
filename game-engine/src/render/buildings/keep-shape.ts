// The Keep: a Norman stone hall of uneven rubble on a sloped base, with flat buttresses, round-headed windows, arrow
// loops, chipped battlements and a forebuilding with an arched door; the first upgrade adds a corner tower, the second
// replaces it all with the gothic keep.
import type * as THREE from 'three';
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import { STAND_HEIGHTS, walkLift } from '../../sim/stand-height';
import type { KeepStage } from '../../sim/keep-stage';
import type { BuildingShape } from './building-shape';
import type { FaceSpot } from './detail-parts';
import { addGothicKeep } from './gothic/gothic-keep';
import { gothicRoofAt, PORCH } from './gothic/gothic-plan';
import { addKeepWorks } from './improvements/keep-works';
import { addKeepCrown, FORE, HALL, type KeepRoof, loopAt, roofOf, TOWER } from './keep-parts';
import { addKeepTower } from './keep-tower';
import { addStringCourse } from './rough-battlements';
import { roughBox } from './rough-geometry';
import { addMasonry, type MasonryHole } from './rough-masonry';
import { addLoop, addRoundArch, openingHole } from './rough-openings';
import { addBarrel, addLitter } from './rough-props';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, FOUNDATION_LIFT, SHAPE_COLORS } from './shape-parts';

export type { KeepRoof } from './keep-parts';

const SALT = 0x4e1;
const PROUD = 0.045;
/** How far the trodden yard shows above the floor. */
const YARD = 0.03;
const STONES = { courseHeight: 0.27, stoneLength: 0.46, proud: PROUD } as const;
const BATTER = { height: 0.5, spread: 0.13 } as const;
/** How far in front of the door a soldier goes out of sight, and comes into it. */
const DOOR_GAP = 0.06;
const TOWER_ROOF = roofOf(TOWER);
const HALL_ROOF = roofOf(HALL);

/** Where a walker stands at the Keep's door: in model units, `height` above the floor on the top step. */
export interface KeepDoorSpot {
  readonly x: number;
  readonly z: number;
  readonly height: number;
}

/** The roof a walker on the Keep tile (dx, dy) from its corner stands on: the corner tower's, else the hall's. */
export function keepRoofAt(dx: number, dy: number, stage: KeepStage = 0): KeepRoof {
  if (stage === 2) return gothicRoofAt(dx, dy);
  return walkLift(ObjectKind.Keep, dx, dy, stage) === STAND_HEIGHTS.keepTowerRoof ? TOWER_ROOF : HALL_ROOF;
}

/** The foot of the Keep's door at `stage`, in model units from its corner: where soldiers go in and out. */
export function keepDoorAt(stage: KeepStage = 0): KeepDoorSpot {
  const { x0, x1, z1 } = stage === 2 ? PORCH : FORE;
  return { x: (x0 + x1) / 2, z: z1 + DOOR_GAP, height: stage === 2 ? 0.15 : 0.22 };
}

export class KeepShape implements BuildingShape {
  /** Creates a new Keep model (see `ImprovableShape.build`); `stage` 1 adds the corner tower, 2 is the gothic keep. */
  public build(stage: KeepStage = 0, level = 0): THREE.Mesh {
    const { width: w, height: d } = OBJECT_KINDS[ObjectKind.Keep];
    if (stage === 2) {
      const gothic = new ShapeBuilder().addFoundation(w, d, SHAPE_COLORS.foundation, YARD);
      addGothicKeep(gothic, level);
      return gothic.build();
    }
    const upgraded = stage === 1;
    const shape = new ShapeBuilder().addFoundation(w, d, SHAPE_COLORS.mud, YARD);
    this.addHall(shape, upgraded);
    this.addButtresses(shape);
    this.addForebuilding(shape);
    if (upgraded) addKeepTower(shape);
    if (level > 0) addKeepWorks(shape, upgraded, level);
    addBarrel(shape, 3.2, 3.6, YARD, 0.1, SALT + 1);
    addBarrel(shape, 2.95, 3.66, YARD, 0.085, SALT + 2);
    addLitter(shape, 0.5, 3.45, YARD, 0.8, 0.35, 8, SALT + 3);
    return shape.build();
  }

  /** The hall: rubble walls with arrow loops below and round-headed windows above, under a crown. Walls the forebuilding or tower hides stay bare. */
  private addHall(shape: ShapeBuilder, upgraded: boolean): void {
    const loops = [
      loopAt(HALL, 'south', 1.05, 0.8), loopAt(HALL, 'south', 2.95, 0.8),
      loopAt(HALL, 'east', 1.2, 0.8), loopAt(HALL, 'east', 2.55, 0.8),
      loopAt(HALL, 'north', 2.0, 0.8), loopAt(HALL, 'west', 2.4, 0.8),
    ];
    const window = (face: FaceSpot['face'], along: number): FaceSpot => ({ wall: HALL, face, along, bottom: 1.58, width: 0.17, height: 0.4 });
    const windows = [
      window('south', 1.0), window('south', 2.0), window('south', 3.0), window('east', 1.2), window('east', 2.55),
      window('north', 2.0), window('west', 2.4),
    ];
    const hidden: MasonryHole[] = [{ face: 'south', from: FORE.x0 + 0.05, to: FORE.x1 - 0.05, bottom: 0, top: FORE.y1 }];
    if (upgraded) {
      hidden.push({ face: 'north', from: 0, to: TOWER.x1, bottom: 0, top: HALL.y1 }, { face: 'west', from: 0, to: TOWER.z1, bottom: 0, top: HALL.y1 });
    }
    const holes = [...hidden, ...[...loops, ...windows].map(openingHole)];
    addMasonry(shape, HALL, { ...STONES, salt: SALT + 10, batter: BATTER, holes });
    loops.forEach((at, i) => addLoop(shape, at, PROUD + 0.012, SALT + 1000 + i * 100));
    windows.forEach((at, i) => addRoundArch(shape, at, PROUD + 0.012, SALT + 2000 + i * 100, 'dark'));
    addStringCourse(shape, { ...HALL, y0: 1.41, y1: 1.49 }, 0.07, SALT + 3000);
    addKeepCrown(shape, HALL, 0.05, SALT + 4000);
  }

  /** Flat Norman buttresses at the front corners and the middle of the east wall, each with a sloped top stone. */
  private addButtresses(shape: ShapeBuilder): void {
    const b = 0.3;
    const { x0, x1, z1 } = HALL;
    const spots: BoxSpec[] = [
      { x0, x1: x0 + b, z0: z1, z1: z1 + 0.13, y0: 0, y1: 1.9 },
      { x0: x1 - b, x1, z0: z1, z1: z1 + 0.13, y0: 0, y1: 1.9 },
      { x0: x1, x1: x1 + 0.13, z0: 1.87 - b / 2, z1: 1.87 + b / 2, y0: 0, y1: 1.9 },
    ];
    spots.forEach((spec, i) => {
      const faces = spec.z0 === z1 ? (['south', 'east', 'west'] as const) : (['east', 'south', 'north'] as const);
      const batter = { height: 0.4, spread: 0.1 };
      addMasonry(shape, spec, { salt: SALT + 5000 + i * 700, courseHeight: 0.32, stoneLength: 0.3, proud: 0.03, batter, faces });
      shape.add(roughBox({ ...spec, y0: spec.y1, y1: spec.y1 + 0.09 }, 0.035, SALT + 5500 + i), SHAPE_COLORS.dressedStone);
    });
  }

  /** The forebuilding at the front: an arched plank door under a crown, and worn steps up to it. */
  private addForebuilding(shape: ShapeBuilder): void {
    const cx = (FORE.x0 + FORE.x1) / 2;
    const door: FaceSpot = { wall: FORE, face: 'south', along: cx, bottom: FOUNDATION_LIFT + 0.12, width: 0.38, height: 0.74 };
    addMasonry(shape, FORE, {
      salt: SALT + 8000, courseHeight: 0.21, stoneLength: 0.34, proud: 0.035, faces: ['south', 'east', 'west'], holes: [openingHole(door)],
    });
    addRoundArch(shape, door, 0.055, SALT + 8500, 'door');
    addKeepCrown(shape, FORE, 0.04, SALT + 9000, ['south', 'east', 'west']);
    for (const [k, y1] of [0.15, 0.22].entries()) {
      const spec: BoxSpec = { x0: cx - 0.34, x1: cx + 0.34, z0: FORE.z1, z1: FORE.z1 + 0.1 * (2 - k), y0: 0, y1 };
      shape.add(roughBox(spec, 0.02, SALT + 9500 + k), SHAPE_COLORS.dressedStone);
    }
  }
}
