// Whole walls in timber: a crooked post-and-beam frame round a wall box, walls of stacked round logs, and boarding.
import * as THREE from 'three';
import type { WallFace } from './detail-parts';
import { facetGeometry, faceFrame, jitter, type Vec3 } from './rough-geometry';
import { rect, slab } from './rough-openings';
import { addHewnBeam } from './rough-timber';
import { shadeVariant } from './shade-variant';
import type { ShapeBuilder } from './shape-builder';
import { type BoxSpec, SHAPE_COLORS } from './shape-parts';

/** Adds corner posts, sills and plates round `wall`, and posts at `alongX` on the long walls and `alongZ` on the ends. */
export function addCrookedFrame(
  shape: ShapeBuilder, wall: BoxSpec, thickness: number, alongX: readonly number[], alongZ: readonly number[], salt: number,
): void {
  const { x0, x1, z0, z1, y0, y1 } = wall;
  let index = salt;
  const beam = (from: Vec3, to: Vec3, share: number): void => addHewnBeam(shape, from, to, thickness * share, index++);
  for (const x of [x0, x1]) for (const z of [z0, z1]) beam([x + jitter(salt, index, 0.02), y0 - 0.02, z], [x, y1, z], 1.2);
  for (const z of [z0, z1]) {
    beam([x0 - 0.05, y1 - 0.03, z], [x1 + 0.05, y1 - 0.03, z], 1);
    beam([x0 - 0.03, y0 + 0.02, z], [x1 + 0.03, y0 + 0.02, z], 0.9);
    for (const x of alongX) beam([x + jitter(salt, index, 0.03), y0, z], [x, y1, z], 0.9);
  }
  for (const x of [x0, x1]) {
    beam([x, y1 - 0.02, z0 - 0.05], [x, y1 - 0.02, z1 + 0.05], 1);
    beam([x, y0 + 0.02, z0 - 0.03], [x, y0 + 0.02, z1 + 0.03], 0.9);
    for (const z of alongZ) beam([x, y0, z + jitter(salt, index, 0.03)], [x, y1, z], 0.9);
  }
}

/** Adds log-cabin walls filling `wall`: `rows` round logs a side, crossed and jutting out at the corners. */
export function addLogWalls(shape: ShapeBuilder, wall: BoxSpec, rows: number, salt: number): void {
  const { x0, x1, z0, z1, y0, y1 } = wall;
  const r = (y1 - y0) / rows / 1.9;
  const jut = 0.09;
  shape.addBox({ x0: x0 + r, x1: x1 - r, z0: z0 + r, z1: z1 - r, y0, y1 }, SHAPE_COLORS.windowDark);
  let index = 0;
  const log = (along: 'x' | 'z', length: number, x: number, y: number, z: number): void => {
    const thick = r * (1 + jitter(salt, index, 0.08));
    const geometry = new THREE.CylinderGeometry(thick, thick * 0.94, length + jitter(salt, index + 90, 0.05), 6).rotateZ(Math.PI / 2);
    if (along === 'z') geometry.rotateY(Math.PI / 2);
    shape.add(geometry.translate(x, y, z), shadeVariant(SHAPE_COLORS.oldWood, salt, index++, 0.2));
  };
  for (let row = 0; row < rows; row++) {
    const y = y0 + ((row + 0.5) * (y1 - y0)) / rows;
    for (const z of [z0 + r, z1 - r]) log('x', x1 - x0 + 2 * jut, (x0 + x1) / 2, y - r * 0.45, z);
    for (const x of [x0 + r, x1 - r]) log('z', z1 - z0 + 2 * jut, x, y + r * 0.45, (z0 + z1) / 2);
  }
}

/** Adds upright boards of uneven length over `face` of `wall`. */
export function addBoarding(shape: ShapeBuilder, wall: BoxSpec, face: WallFace, width: number, salt: number): void {
  const frame = faceFrame(wall, face);
  const count = Math.max(2, Math.round((frame.to - frame.from) / width));
  const step = (frame.to - frame.from) / count;
  for (let i = 0; i < count; i++) {
    const ring = rect(frame.from + i * step + 0.003, frame.from + (i + 1) * step - 0.003, wall.y0 + Math.abs(jitter(salt, i, 0.03)), wall.y1 - Math.abs(jitter(salt, i + 30, 0.02)));
    shape.add(facetGeometry(slab(frame, ring, 0.026 + jitter(salt, i + 60, 0.008))), shadeVariant(SHAPE_COLORS.oldWood, salt, i, 0.24));
  }
}
