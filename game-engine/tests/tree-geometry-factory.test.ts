import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TreeGeometryFactory } from '../src/render/tree-geometry-factory';
import { ALL_TREE_SPECIES, TREE_SPECIES, TreeSpecies } from '../src/render/tree-species';

const factory = new TreeGeometryFactory();
const geometries = new Map(ALL_TREE_SPECIES.map((s) => [s, factory.create(s)] as const));

function triangles(geometry: THREE.BufferGeometry): number {
  return (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
}

function box(species: TreeSpecies): THREE.Box3 {
  const geometry = geometries.get(species)!;
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
}

describe('TreeGeometryFactory', () => {
  it('gives every species position, normal and color attributes of equal count', () => {
    for (const geometry of geometries.values()) {
      const count = geometry.getAttribute('position').count;
      expect(count).toBeGreaterThan(0);
      expect(geometry.getAttribute('normal').count).toBe(count);
      expect(geometry.getAttribute('color').count).toBe(count);
    }
  });

  it('stays within the triangle budget', () => {
    const counts = ALL_TREE_SPECIES.map((s) => triangles(geometries.get(s)!));
    for (const count of counts) expect(count).toBeLessThanOrEqual(850);
    // Far trees are drawn by the thousand.
    for (const species of ALL_TREE_SPECIES) {
      const far = factory.create(species, 'far');
      expect(triangles(far), `species ${species}`).toBeLessThanOrEqual(170);
      far.dispose();
    }
  });

  it('stands every tree on y = 0 and makes it as tall as its species', () => {
    for (const species of ALL_TREE_SPECIES) {
      expect(box(species).min.y).toBeCloseTo(0, 5);
      expect(box(species).max.y).toBeCloseTo(TREE_SPECIES[species].height, 1);
    }
  });

  it('keeps far trees the size and shape of near ones', () => {
    for (const species of ALL_TREE_SPECIES) {
      const far = factory.create(species, 'far').boundingBox!;
      expect(far.max.y).toBeCloseTo(box(species).max.y, 5);
      expect((far.max.x - far.min.x) / (box(species).max.x - box(species).min.x)).toBeGreaterThan(0.75);
      expect((far.max.x - far.min.x) / (box(species).max.x - box(species).min.x)).toBeLessThan(1.25);
    }
  });

  it('reaches about as far as its species says, which sizes its shadow', () => {
    for (const species of ALL_TREE_SPECIES) {
      const { crownRadius } = TREE_SPECIES[species];
      const reach = (box(species).max.x - box(species).min.x) / 2;
      expect(reach, `species ${species}`).toBeGreaterThan(crownRadius * 0.75);
      expect(reach, `species ${species}`).toBeLessThan(crownRadius * 1.3);
    }
  });

  it('turns every face of a crown to the side it is lit from, so none is culled', () => {
    const [a, b, c, n] = [0, 1, 2, 3].map(() => new THREE.Vector3());
    for (const species of [TreeSpecies.Pine, TreeSpecies.Oak, TreeSpecies.Birch]) {
      const { position, normal, foliage } = geometries.get(species)!.attributes;
      let leaves = 0;
      let away = 0;
      for (let i = 0; i < position.count; i += 3) {
        if (foliage.getX(i) === 0) continue;
        leaves++;
        a.fromBufferAttribute(position, i);
        const face = b.fromBufferAttribute(position, i + 1).sub(a).cross(c.fromBufferAttribute(position, i + 2).sub(a));
        if (face.dot(n.fromBufferAttribute(normal, i)) <= 0) away++;
      }
      expect(leaves).toBeGreaterThan(50);
      expect(away / leaves, `species ${species}`).toBeLessThan(0.05);
    }
  });

  it('marks wood and leaves apart: only leaves sway', () => {
    const dead = geometries.get(TreeSpecies.Dead)!.getAttribute('foliage');
    for (let i = 0; i < dead.count; i++) expect(dead.getX(i)).toBe(0);
    const oak = geometries.get(TreeSpecies.Oak)!.getAttribute('foliage').array;
    expect(oak).toContain(0);
    expect(Math.max(...oak)).toBeCloseTo(1, 1);
  });

  it('gives the dead tree no green vertex', () => {
    const color = geometries.get(TreeSpecies.Dead)!.getAttribute('color');
    for (let i = 0; i < color.count; i++) {
      const g = color.getY(i);
      expect(g > color.getX(i) && g > color.getZ(i), `vertex ${i} is green`).toBe(false);
    }
  });

  it('makes birches and pines at least as tall as oaks, and oaks broader', () => {
    const height = (s: TreeSpecies): number => box(s).max.y;
    const width = (s: TreeSpecies): number => box(s).max.x - box(s).min.x;
    expect(height(TreeSpecies.Birch)).toBeGreaterThanOrEqual(height(TreeSpecies.Oak));
    expect(height(TreeSpecies.Pine)).toBeGreaterThanOrEqual(height(TreeSpecies.Oak));
    expect(width(TreeSpecies.Oak)).toBeGreaterThan(width(TreeSpecies.Birch));
  });

  it('keeps the average tree about 3 units tall, well above people and hovels', () => {
    const avg = ALL_TREE_SPECIES.reduce<number>((sum, s) => sum + box(s).max.y, 0) / ALL_TREE_SPECIES.length;
    expect(avg).toBeGreaterThan(2.8);
    expect(avg).toBeLessThan(3.4);
  });
});
