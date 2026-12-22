import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BATTLEMENT_SIZES } from '../src/render/buildings/battlements';
import { KeepShape, keepRoofAt } from '../src/render/buildings/keep-shape';
import { addRoughParapet } from '../src/render/buildings/rough-battlements';
import { ShapeBuilder } from '../src/render/buildings/shape-builder';
import { TOWER_TOP, TowerShape } from '../src/render/buildings/tower-shape';

const { breastwork, merlonHeight, cap } = BATTLEMENT_SIZES;
/** How far above its walk the battlements of any walk rise: the same for walls, towers and the keep. */
const RISE = breastwork + merlonHeight + cap;

/** The highest point of `mesh` within `x0..x1` and `z0..z1` (model space). */
function topIn(mesh: THREE.Mesh, x0: number, x1: number, z0: number, z1: number): number {
  const position = mesh.geometry.getAttribute('position');
  let top = -Infinity;
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    if (x > x0 && x < x1 && z > z0 && z < z1) top = Math.max(top, position.getY(i));
  }
  return top;
}

describe('addRoughParapet', () => {
  it('spaces merlons two to a tile along any length, with crenels between them', () => {
    const shape = new ShapeBuilder();
    addRoughParapet(shape, { x0: 0, z0: 0, x1: 2, z1: 1 }, ['north'], 1, 3);
    const mesh = shape.build();
    // A merlon's cap reaches 0.17 either side of its centre; the next one is 0.5 away.
    for (const centre of [0.25, 0.75, 1.25, 1.75]) expect(topIn(mesh, centre - 0.18, centre + 0.18, -1, 2)).toBeCloseTo(1 + RISE);
    for (const crenel of [0.5, 1, 1.5]) expect(topIn(mesh, crenel - 0.05, crenel + 0.05, -1, 2)).toBeLessThanOrEqual(1 + breastwork);
  });
});

describe('tower and keep battlements', () => {
  it('crowns the tower top with the walls\' battlements', () => {
    const tower = new TowerShape().build();
    // The south edge, west of the banner in the middle.
    expect(topIn(tower, 0, 0.8, 1.6, 2)).toBeCloseTo(TOWER_TOP + RISE);
  });

  it('crowns the keep hall roof with the walls\' battlements', () => {
    const keep = new KeepShape().build();
    const roof = keepRoofAt(3, 3);
    // The hall's east edge, clear of the corner tower.
    expect(topIn(keep, roof.x1, roof.x1 + 0.5, 2, 3)).toBeCloseTo(roof.height + RISE);
  });
});
