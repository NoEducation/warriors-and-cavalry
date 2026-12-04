import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { StairsShape } from '../src/render/buildings/stairs-shape';
import { WALL_SIZES } from '../src/render/buildings/castle-parts';


/** Highest point of the mesh's vertices within `inside` of world (x, z). */
function topWhere(mesh: THREE.Mesh, inside: (x: number, z: number) => boolean): number {
  const position = mesh.geometry.getAttribute('position');
  let top = -Infinity;
  for (let i = 0; i < position.count; i++) {
    if (inside(position.getX(i), position.getZ(i))) top = Math.max(top, position.getY(i));
  }
  return top;
}

describe('StairsShape', () => {
  it('rises to the wall walk on the side it faces and stays low on the other', () => {
    const shape = new StairsShape();
    const north = shape.build('north');
    expect(topWhere(north, (_x, z) => z < 0.1)).toBeCloseTo(WALL_SIZES.walkHeight);
    expect(topWhere(north, (_x, z) => z > 0.9)).toBeLessThan(0.5);
    const east = shape.build('east');
    expect(topWhere(east, (x) => x > 0.9)).toBeCloseTo(WALL_SIZES.walkHeight);
    expect(topWhere(east, (x) => x < 0.1)).toBeLessThan(0.5);
  });
});
