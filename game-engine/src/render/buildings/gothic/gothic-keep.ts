// The gothic keep: a nave between two terraces, flying buttresses down both sides, a great tower at the back corner and
// a front of twin spires. It replaces the whole model of the older keep.
import { ALL_SIDES } from '../battlements';
import type { FaceSpot, WallFace } from '../detail-parts';
import { addBand, addSpike, addStuds } from '../improvements/castle-works';
import { faceFrame } from '../rough-geometry';
import type { ShapeBuilder } from '../shape-builder';
import { type BoxSpec, SHAPE_COLORS as C } from '../shape-parts';
import { addFront, addNave } from './gothic-front';
import { BODY, FRONT_TOWERS, GREAT_TOWER } from './gothic-plan';
import { addAshlar, addFlyingButtress, addGabledParapet, addMoulding, addTurret } from './gothic-spires';
import { addLancet } from './gothic-windows';

const SALT = 0x6071;
/** Where the piers of the flying buttresses stand, west and east of the body. */
const PIERS = { west: 0.31, east: 3.69 } as const;

/** Adds the gothic keep with what `level` improvements have built onto it. */
export function addGothicKeep(shape: ShapeBuilder, level: number): void {
  addBody(shape);
  addNave(shape);
  addGreatTower(shape);
  addFront(shape);
  if (level >= 2) addCladding(shape);
  if (level >= 3) addIron(shape);
}

/** The body: tall windows between the buttresses, under a paved terrace with a gabled parapet. */
function addBody(shape: ShapeBuilder): void {
  addAshlar(shape, BODY);
  addMoulding(shape, BODY, 0, 0.3, 0.06);
  for (const box of [{ ...BODY, x0: 1.6, y1: BODY.y1 - 0.01 }, { ...BODY, z0: 1.6, y1: BODY.y1 - 0.01 }]) addMoulding(shape, box, BODY.y1 - 0.13, BODY.y1 - 0.005, 0.05);
  const tall = (face: WallFace, along: number): FaceSpot => ({ wall: BODY, face, along, bottom: 0.62, width: 0.34, height: 1.5 });
  const spots = [
    tall('west', 2.3), tall('east', 1.02), tall('east', 1.68), tall('east', 2.33),
    tall('north', 1.9), tall('north', 2.42), tall('north', 2.94),
    { ...tall('south', 1.3), width: 0.24 }, { ...tall('south', 2.7), width: 0.24 },
  ];
  spots.forEach((at, i) => addLancet(shape, at, SALT + i));
  for (const z of [1.93, 2.68]) addFlyingButtress(shape, PIERS.west, BODY.x0, z);
  for (const z of [0.7, 1.35, 2.0, 2.68]) addFlyingButtress(shape, PIERS.east, BODY.x1, z);
  addGabledParapet(shape, { x0: BODY.x0, x1: 1.55, z0: 1.55, z1: BODY.z1 }, ['west', 'south'], BODY.y1);
  addGabledParapet(shape, { x0: 2.45, x1: BODY.x1, z0: BODY.z0, z1: BODY.z1 }, ['east', 'south', 'north'], BODY.y1);
  addTurret(shape, BODY.x1 - 0.04, BODY.z0 + 0.04, 0, 3.4, 0.17, 1.0);
}

/** The great tower: two storeys of paired windows, turrets with spires at its corners and an open roof for archers. */
function addGreatTower(shape: ShapeBuilder): void {
  const tower = GREAT_TOWER;
  addAshlar(shape, tower);
  addMoulding(shape, tower, 0, 0.3, 0.05);
  for (const y of [1.12, 2.72]) addMoulding(shape, tower, y, y + 0.08, 0.045);
  addMoulding(shape, tower, tower.y1 - 0.16, tower.y1 - 0.005, 0.06);
  ALL_SIDES.forEach((face, i) => {
    for (const [k, along] of [0.71, 1.08].entries()) {
      addLancet(shape, { wall: tower, face, along, bottom: 3.02, width: 0.25, height: 1.1 }, SALT + 100 + i * 10 + k);
      if (face === 'north' || face === 'west') addLancet(shape, { wall: tower, face, along, bottom: 1.4, width: 0.25, height: 1.1 }, SALT + 200 + i * 10 + k);
    }
  });
  addGabledParapet(shape, tower, ALL_SIDES, tower.y1);
  for (const x of [tower.x0 + 0.06, tower.x1 - 0.06]) for (const z of [tower.z0 + 0.06, tower.z1 - 0.06]) addTurret(shape, x, z, 0, tower.y1 + 0.5, 0.15, 0.95);
}

/** The second improvement: bands of white stone round the front towers and the body. */
function addCladding(shape: ShapeBuilder): void {
  const white = 0xe6dcc4;
  const band = (box: BoxSpec, face: WallFace, y: number, salt: number): void => addBand(shape, faceFrame(box, face), y, y + 0.09, 0.05, 4, white, salt);
  FRONT_TOWERS.forEach((tower, i) => ALL_SIDES.forEach((face, k) => band(tower, face, 2.54, SALT + 300 + i * 40 + k * 10)));
  (['north', 'west'] as const).forEach((face, k) => [0.84, 2.56].forEach((y, i) => band(GREAT_TOWER, face, y, SALT + 400 + k * 20 + i * 10)));
  (['east', 'north'] as const).forEach((face, k) => band(BODY, face, 0.4, SALT + 500 + k * 10));
}

/** The third improvement: studded iron round the great tower and the front towers, and spikes along the terrace. */
function addIron(shape: ShapeBuilder): void {
  [GREAT_TOWER, ...FRONT_TOWERS].forEach((tower, i) => ALL_SIDES.forEach((face, k) => {
    const frame = faceFrame(tower, face);
    addBand(shape, frame, 1.2, 1.27, 0.06, 1, C.iron, SALT + 600 + i * 40 + k);
    addStuds(shape, frame, 1.235, 0.06, i === 0 ? 7 : 4);
  }));
  for (const z of [1.0, 1.65, 2.3]) addSpike(shape, BODY.x1 - 0.04, BODY.y1 + 0.38, z, 0.36);
}
