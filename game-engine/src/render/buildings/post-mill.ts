// The farm's post mill, the windmill of the late 12th century: a boarded timber house balanced on one great post over
// a trestle, with a ladder to its door. Its sails are a mesh of their own, because they turn (see `MillSails`).
import type * as THREE from 'three';
import { jitter, roughBox, type Vec3 } from './rough-geometry';
import { addPlankDoor } from './rough-openings';
import { addBoarding } from './rough-frame';
import { addBoardGable } from './rough-roof';
import { addHewnBeam } from './rough-timber';
import { shadeVariant } from './shade-variant';
import { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS as C } from './shape-parts';

/** Where the mill's post stands in the farm's footprint, and where its sails turn, facing south (+z). */
export const POST_MILL = Object.freeze({
  x: 1.16,
  z: 0.86,
  hub: Object.freeze({ y: 1.7, z: 1.46 }),
  sailLength: 0.96,
});
/** The mill house round its post, with the sails' end at +x; the finished mill is turned to face south. */
const HOUSE: BoxSpec = { x0: -0.4, x1: 0.4, z0: -0.35, z1: 0.35, y0: 0.76, y1: 1.62 };
/** One sail: its cloth's width, where the lattice starts along the arm, and its bars. */
const SAIL = { width: 0.25, start: 0.2, bars: 6, timber: 0.035 } as const;
const SALT = 0x5a1;

/** A new geometry of the mill without its sails, standing on y = 0 at its place in the farm's footprint. */
export function postMillGeometry(): THREE.BufferGeometry {
  const shape = new ShapeBuilder();
  addTrestle(shape);
  shape.addBox({ x0: HOUSE.x0 + 0.01, x1: HOUSE.x1 - 0.01, z0: HOUSE.z0 + 0.01, z1: HOUSE.z1 - 0.01, y0: HOUSE.y0, y1: HOUSE.y1 }, C.door);
  for (const [i, face] of (['north', 'south', 'east', 'west'] as const).entries()) addBoarding(shape, HOUSE, face, 0.1, SALT + i * 40);
  let salt = SALT + 200;
  for (const x of [HOUSE.x0, HOUSE.x1]) {
    for (const z of [HOUSE.z0, HOUSE.z1]) addHewnBeam(shape, [x, HOUSE.y0 - 0.05, z], [x, HOUSE.y1, z], 0.075, salt++);
  }
  for (const z of [HOUSE.z0, HOUSE.z1]) addHewnBeam(shape, [HOUSE.x0 - 0.06, HOUSE.y0, z], [HOUSE.x1 + 0.06, HOUSE.y0, z], 0.075, salt++);
  addBoardGable(shape, HOUSE, 0.44, 0.07, SALT + 300);
  addPlankDoor(shape, { wall: HOUSE, face: 'north', along: 0, bottom: HOUSE.y0 + 0.04, width: 0.26, height: 0.5 }, SALT + 420);
  addSteps(shape);
  // The windshaft carrying the sails.
  addHewnBeam(shape, [HOUSE.x1 - 0.1, POST_MILL.hub.y, 0], [POST_MILL.hub.z - POST_MILL.z + 0.05, POST_MILL.hub.y, 0], 0.11, SALT + 440, C.logs);
  const mesh = shape.build();
  (mesh.material as THREE.Material).dispose();
  return mesh.geometry.rotateY(-Math.PI / 2).translate(POST_MILL.x, 0, POST_MILL.z);
}

/** The great post, its crossed ground beams on stones, and the slanting bars that hold it up. */
function addTrestle(shape: ShapeBuilder): void {
  addHewnBeam(shape, [0, 0, 0], [0, HOUSE.y0 + 0.05, 0], 0.17, SALT + 100, C.logs);
  const reach = 0.42;
  for (const [i, [x, z]] of ([[1, 1], [1, -1], [-1, 1], [-1, -1]] as const).entries()) {
    const foot: Vec3 = [x * reach, 0.13, z * reach];
    addHewnBeam(shape, [0, 0.13, 0], [foot[0] * 1.08, 0.13, foot[2] * 1.08], 0.1, SALT + 110 + i);
    addHewnBeam(shape, foot, [x * 0.05, HOUSE.y0 - 0.12, z * 0.05], 0.075, SALT + 120 + i);
    const stone: BoxSpec = { x0: foot[0] - 0.09, x1: foot[0] + 0.09, z0: foot[2] - 0.09, z1: foot[2] + 0.09, y0: 0, y1: 0.1 };
    shape.add(roughBox(stone, 0.02, SALT + 130 + i), C.rubble);
  }
}

/** Open steps from the yard up to the door. */
function addSteps(shape: ShapeBuilder): void {
  const [foot, head] = [{ y: 0.03, z: -0.86 }, { y: HOUSE.y0 + 0.02, z: HOUSE.z0 - 0.06 }];
  for (const x of [-0.13, 0.13]) addHewnBeam(shape, [x, foot.y, foot.z], [x, head.y, head.z], 0.045, SALT + 140 + Math.sign(x));
  for (let i = 1; i <= 6; i++) {
    const [y, z] = [foot.y + ((head.y - foot.y) * i) / 6.4, foot.z + ((head.z - foot.z) * i) / 6.4];
    shape.add(roughBox({ x0: -0.14, x1: 0.14, z0: z - 0.045, z1: z + 0.045, y0: y, y1: y + 0.025 }, 0.008, SALT + 150 + i), C.wattle, C.oldWood);
  }
}

/**
 * A new mesh of the four cloth-covered lattice sails facing +z, turning about the axis x = 0, y = `axisHeight`. The
 * building material darkens whatever is near y = 0, so the axis must lie well above it. The caller disposes the mesh.
 */
export function millSailsMesh(axisHeight: number): THREE.Mesh {
  const shape = new ShapeBuilder();
  const { width, start, bars, timber } = SAIL;
  const length = POST_MILL.sailLength;
  for (let arm = 0; arm < 4; arm++) {
    const salt = SALT + 500 + arm * 40;
    const [ux, uy] = [[0, 1], [1, 0], [0, -1], [-1, 0]][arm];
    /** The point `r` out along the arm, `side` across it and `z` forward. */
    const at = (r: number, side: number, z: number): Vec3 => [ux * r + uy * side, axisHeight + uy * r - ux * side, z];
    addHewnBeam(shape, at(0, 0, 0), at(length, 0, 0), timber * 1.7, salt);
    addHewnBeam(shape, at(start, width, 0.01), at(length - 0.02, width, 0.01), timber * 0.8, salt + 1);
    for (let i = 0; i < bars; i++) {
      const r = start + ((length - 0.03 - start) * i) / (bars - 1);
      addHewnBeam(shape, at(r, -0.05, 0.02), at(r, width + 0.03, 0.02), timber * 0.7, salt + 2 + i);
    }
    // Patched linen, behind the bars and stopping short of the tip on a torn edge.
    for (let i = 0; i + 1 < bars; i++) {
      const [r0, r1] = [i, i + 1].map((k) => start + ((length - 0.05 - start) * k) / (bars - 1));
      const [a, b] = [at(r0, 0.01, -0.012), at(r1, width - 0.01 - Math.abs(jitter(salt, i, 0.02)), -0.004)];
      const box: BoxSpec = {
        x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]), z0: a[2], z1: b[2],
      };
      shape.addBox(box, shadeVariant(C.linen, salt, i + 20, 0.13), C.linen);
    }
  }
  shape.add(roughBox({ x0: -0.075, x1: 0.075, y0: axisHeight - 0.075, y1: axisHeight + 0.075, z0: -0.05, z1: 0.07 }, 0.015, SALT + 700), C.iron);
  return shape.build();
}
