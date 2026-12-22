import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { roughBox } from '../src/render/buildings/rough-geometry';
import { addMasonry } from '../src/render/buildings/rough-masonry';
import { addDaubWall, addHewnBeam } from '../src/render/buildings/rough-timber';
import { addBoardGable } from '../src/render/buildings/rough-roof';
import { addSaggingThatch } from '../src/render/buildings/rough-thatch';
import { ShapeBuilder } from '../src/render/buildings/shape-builder';
import type { BoxSpec } from '../src/render/buildings/shape-parts';

const WALL: BoxSpec = { x0: 0.4, z0: 0.5, x1: 1.8, z1: 1.6, y0: 0, y1: 1 };

function meshOf(fill: (shape: ShapeBuilder) => void): THREE.Mesh {
  const shape = new ShapeBuilder();
  fill(shape);
  const mesh = shape.build();
  (mesh.material as THREE.Material).side = THREE.DoubleSide;
  mesh.updateMatrixWorld();
  return mesh;
}

/** Height of `mesh` seen from straight above at (x, z), or -Infinity where there is nothing. */
function topAt(mesh: THREE.Mesh, x: number, z: number): number {
  const hit = new THREE.Raycaster(new THREE.Vector3(x, 9, z), new THREE.Vector3(0, -1, 0)).intersectObject(mesh)[0];
  return hit ? hit.point.y : -Infinity;
}

describe('rough parts', () => {
  it('keeps a rough box inside the box it was given', () => {
    const box = new THREE.Box3().setFromBufferAttribute(roughBox(WALL, 0.05, 3).getAttribute('position') as THREE.BufferAttribute);
    const slack = 1e-6;
    expect(box.min.x).toBeGreaterThanOrEqual(WALL.x0 - slack);
    expect(box.max.x).toBeLessThanOrEqual(WALL.x1 + slack);
    expect(box.min.y).toBeGreaterThanOrEqual(WALL.y0 - slack);
    expect(box.max.y).toBeLessThanOrEqual(WALL.y1 + slack);
    expect(box.max.z - box.min.z).toBeLessThanOrEqual(WALL.z1 - WALL.z0 + slack);
  });

  it('builds the same stones every time, standing no further out than asked', () => {
    const build = (): THREE.Mesh => meshOf((s) => addMasonry(s, WALL, { salt: 5, courseHeight: 0.2, stoneLength: 0.35, proud: 0.04 }));
    const [a, b] = [build(), build()];
    expect(Array.from(a.geometry.getAttribute('position').array)).toEqual(Array.from(b.geometry.getAttribute('position').array));
    const box = new THREE.Box3().setFromObject(a);
    expect(box.min.x).toBeGreaterThanOrEqual(WALL.x0 - 0.0401);
    expect(box.max.z).toBeLessThanOrEqual(WALL.z1 + 0.0401);
    expect(box.min.y).toBeGreaterThanOrEqual(-1e-6);
    expect(box.max.y).toBeLessThanOrEqual(1 + 1e-6);
  });

  it('turns every stone and roof face outward, so none is culled', () => {
    const shape = new ShapeBuilder();
    addMasonry(shape, WALL, { salt: 5, courseHeight: 0.2, stoneLength: 0.35, proud: 0.04 });
    addSaggingThatch(shape, WALL, 0.7, 0.15, 7);
    const mesh = shape.build(); // front faces only
    mesh.updateMatrixWorld();
    const hit = new THREE.Raycaster(new THREE.Vector3(1.1, 0.5, 5), new THREE.Vector3(0, 0, -1)).intersectObject(mesh)[0];
    expect(hit.point.z).toBeGreaterThanOrEqual(WALL.z1 - 1e-6);
    expect(topAt(mesh, 0.9, 0.8)).toBeGreaterThan(WALL.y1);
  });

  it('leaves stones out where there is an opening', () => {
    const holes = [{ face: 'south' as const, from: 0.9, to: 1.3, bottom: 0.2, top: 0.8 }];
    const mesh = meshOf((s) => addMasonry(s, WALL, { salt: 5, courseHeight: 0.2, stoneLength: 0.35, proud: 0.04, holes }));
    const hit = new THREE.Raycaster(new THREE.Vector3(1.1, 0.5, 5), new THREE.Vector3(0, 0, -1)).intersectObject(mesh)[0];
    expect(hit.point.z).toBeCloseTo(WALL.z1);
  });

  it('covers the whole wall box with thatch, and sags the ridge in the middle', () => {
    const mesh = meshOf((s) => addSaggingThatch(s, WALL, 0.7, 0.15, 7));
    for (let x = WALL.x0; x <= WALL.x1; x += 0.1) {
      for (let z = WALL.z0; z <= WALL.z1; z += 0.1) expect(topAt(mesh, x, z), `${x}, ${z}`).toBeGreaterThan(WALL.y1);
    }
    const middle = (WALL.z0 + WALL.z1) / 2;
    expect(topAt(mesh, 1.1, middle)).toBeLessThan(topAt(mesh, WALL.x0, middle));
    const box = new THREE.Box3().setFromObject(mesh);
    expect(box.min.x).toBeGreaterThanOrEqual(WALL.x0 - 0.2);
    expect(box.max.z).toBeLessThanOrEqual(WALL.z1 + 0.2);
  });

  it('covers the whole wall box with boards, inside the overhang', () => {
    const mesh = meshOf((s) => addBoardGable(s, WALL, 0.6, 0.12, 9));
    for (let x = WALL.x0; x <= WALL.x1; x += 0.1) {
      for (let z = WALL.z0; z <= WALL.z1; z += 0.1) expect(topAt(mesh, x, z), `${x}, ${z}`).toBeGreaterThan(WALL.y1);
    }
    const box = new THREE.Box3().setFromObject(mesh);
    expect(box.min.x).toBeGreaterThanOrEqual(WALL.x0 - 0.15);
    expect(box.max.z).toBeLessThanOrEqual(WALL.z1 + 0.15);
  });

  it('keeps beams and daub close to where they were put', () => {
    const beam = new THREE.Box3().setFromObject(meshOf((s) => addHewnBeam(s, [0, 0, 0], [0, 1, 0], 0.1, 2)));
    expect(beam.max.y).toBeCloseTo(1);
    expect(beam.max.x).toBeLessThan(0.08);
    const daub = new THREE.Box3().setFromObject(meshOf((s) => addDaubWall(s, WALL, 'south', 4)));
    expect(daub.max.z).toBeLessThan(WALL.z1 + 0.06);
    expect(daub.min.z).toBeGreaterThanOrEqual(WALL.z1 - 1e-6);
  });
});
