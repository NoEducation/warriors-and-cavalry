// The front of the gothic keep: the nave under its steep slate roof, the rose window and portal, and the twin towers.
import * as THREE from 'three';
import type { FaceSpot, WallFace } from '../detail-parts';
import { blockFacets, faceFrame, facetGeometry, type Vec3 } from '../rough-geometry';
import type { ShapeBuilder } from '../shape-builder';
import { type BoxSpec, SHAPE_COLORS as C } from '../shape-parts';
import { FRONT_TOWERS, GOTHIC_COLORS as G, NAVE, NAVE_RIDGE } from './gothic-plan';
import { addAshlar, addMoulding, addPinnacle, addSpire, gable } from './gothic-spires';
import { addLancet, addPortal, addRose } from './gothic-windows';

const SALT = 0x607;
const MIDDLE = (NAVE.x0 + NAVE.x1) / 2;
const PORCH: BoxSpec = { x0: MIDDLE - 0.36, x1: MIDDLE + 0.36, z0: NAVE.z1, z1: NAVE.z1 + 0.22, y0: 0, y1: 1.32 };

/** Adds the nave: its clerestory windows, gables, steep roof with a gilded crest, and the slender spire over it. */
export function addNave(shape: ShapeBuilder): void {
  addAshlar(shape, NAVE);
  shape.add(gable(NAVE, NAVE_RIDGE - NAVE.y1 - 0.06, true), G.ashlar, C.stone);
  addMoulding(shape, NAVE, NAVE.y1 - 0.07, NAVE.y1, 0.05);
  const clerestory = (face: WallFace, along: number): FaceSpot => ({ wall: NAVE, face, along, bottom: 2.94, width: 0.24, height: 0.4 });
  const spots = [...[1.85, 2.25, 2.65].map((z) => clerestory('west', z)), ...[0.85, 1.3, 1.75, 2.2, 2.65].map((z) => clerestory('east', z))];
  spots.forEach((at, i) => addLancet(shape, at, SALT + i));
  addRose(shape, faceFrame(NAVE, 'north'), MIDDLE, 3.55, 0.24);
  addNaveRoof(shape);
  for (let z = NAVE.z0 + 0.2; z < NAVE.z1; z += 0.17) shape.add(new THREE.ConeGeometry(0.028, 0.13, 4).translate(MIDDLE, NAVE_RIDGE + 0.09, z), G.crest);
  shape.add(new THREE.CylinderGeometry(0.15, 0.17, 0.5, 8, 1, true).translate(MIDDLE, NAVE_RIDGE, 1.75), G.carved);
  addSpire(shape, MIDDLE, NAVE_RIDGE + 0.24, 1.75, 0.15, 1.35, true);
}

/** The two slate slopes, reaching out over the walls, with carved copings on both gables. */
function addNaveRoof(shape: ShapeBuilder): void {
  const drop = 0.1;
  for (const side of [-1, 1]) {
    const eave = MIDDLE + side * ((NAVE.x1 - NAVE.x0) / 2 + 0.09);
    const slope = (z0: number, z1: number, lift: number): THREE.BufferGeometry => {
      const ring = (z: number): Vec3[] => [[eave, NAVE.y1 - drop + lift, z], [MIDDLE, NAVE_RIDGE + lift, z], [MIDDLE, NAVE_RIDGE - 0.12, z], [eave, NAVE.y1 - drop - 0.07, z]];
      return facetGeometry(blockFacets(ring(z0), ring(z1)));
    };
    shape.add(slope(NAVE.z0, NAVE.z1, 0), G.slate, C.hutRoof);
    for (const z of [NAVE.z0 - 0.05, NAVE.z1 - 0.03]) shape.add(slope(z, z + 0.09, 0.05), G.carved);
  }
}

/** Adds the west front: the portal in its gabled porch, the rose window over it, and the twin towers with their spires. */
export function addFront(shape: ShapeBuilder): void {
  const face = faceFrame(NAVE, 'south');
  addRose(shape, face, MIDDLE, 2.72, 0.29);
  addLancet(shape, { wall: NAVE, face: 'south', along: MIDDLE, bottom: 3.42, width: 0.22, height: 0.5 }, SALT + 40);
  addMoulding(shape, { ...NAVE, z0: NAVE.z1 - 0.1 }, 2.22, 2.29, 0.05);
  addAshlar(shape, PORCH);
  shape.add(gable(PORCH, 0.62, true), G.ashlar, C.stone);
  addPorchRoof(shape);
  addPortal(shape, { wall: PORCH, face: 'south', along: MIDDLE, bottom: 0.16, width: 0.38, height: 1.0 });
  for (const x of [PORCH.x0, PORCH.x1]) addPinnacle(shape, x, PORCH.y1 - 0.04, PORCH.z1 - 0.06, 0.13, 0.56);
  for (const [k, y1] of [0.08, 0.15].entries()) {
    shape.addBox({ x0: MIDDLE - 0.4, x1: MIDDLE + 0.4, z0: PORCH.z1, z1: PORCH.z1 + 0.14 * (2 - k), y0: 0, y1 }, G.carved);
  }
  FRONT_TOWERS.forEach((tower, i) => addFrontTower(shape, tower, SALT + 100 * (i + 1)));
}

function addPorchRoof(shape: ShapeBuilder): void {
  const [y, top] = [PORCH.y1 - 0.06, PORCH.y1 + 0.7];
  for (const side of [-1, 1]) {
    const eave = MIDDLE + side * 0.43;
    const ring = (z: number): Vec3[] => [[eave, y, z], [MIDDLE, top, z], [MIDDLE, top - 0.12, z], [eave - side * 0.03, y - 0.05, z]];
    shape.add(facetGeometry(blockFacets(ring(PORCH.z0), ring(PORCH.z1 + 0.05))), G.carved);
  }
  shape.add(new THREE.OctahedronGeometry(0.06).translate(MIDDLE, top + 0.05, PORCH.z1), G.crest);
}

/** One of the twin towers: three storeys of windows and mouldings, corner pinnacles, a tall spire and a long banner. */
function addFrontTower(shape: ShapeBuilder, tower: BoxSpec, salt: number): void {
  addAshlar(shape, tower);
  addMoulding(shape, tower, 0, 0.28, 0.06);
  for (const y of [1.12, 2.42]) addMoulding(shape, tower, y, y + 0.07, 0.04);
  addMoulding(shape, tower, tower.y1 - 0.1, tower.y1, 0.05);
  const [x, z] = [(tower.x0 + tower.x1) / 2, (tower.z0 + tower.z1) / 2];
  const outer: WallFace = x < MIDDLE ? 'west' : 'east';
  (['south', 'north', 'east', 'west'] as const).forEach((face, i) => {
    const along = face === 'south' || face === 'north' ? x : z;
    addLancet(shape, { wall: tower, face, along, bottom: 2.72, width: 0.28, height: 0.82 }, salt + i);
  });
  addLancet(shape, { wall: tower, face: outer, along: z, bottom: 1.35, width: 0.24, height: 0.85 }, salt + 10);
  addLancet(shape, { wall: tower, face: 'south', along: x, bottom: 0.42, width: 0.2, height: 0.56 }, salt + 11);
  shape.addBox({ x0: x - 0.13, x1: x + 0.13, z0: tower.z1 + 0.04, z1: tower.z1 + 0.06, y0: 1.32, y1: 2.36 }, C.banner);
  shape.addBox({ x0: x - 0.13, x1: x + 0.13, z0: tower.z1 + 0.04, z1: tower.z1 + 0.065, y0: 1.42, y1: 1.48 }, G.crest);
  shape.add(new THREE.OctahedronGeometry(0.075).scale(1, 1.4, 0.3).translate(x, 1.92, tower.z1 + 0.065), G.crest);
  for (const px of [tower.x0 + 0.05, tower.x1 - 0.05]) for (const pz of [tower.z0 + 0.05, tower.z1 - 0.05]) addPinnacle(shape, px, tower.y1, pz, 0.11, 0.55);
  addSpire(shape, x, tower.y1, z, 0.27, 1.95, true);
}
