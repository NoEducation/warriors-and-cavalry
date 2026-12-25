import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TERRAIN_MESH_CONFIG, TerrainMeshBuilder } from '../src/render/terrain-mesh-builder';
import { GameMap } from '../src/sim/game-map';
import { TileType } from '../src/sim/tiles';

function flatMap(width: number, height: number): GameMap {
  return new GameMap(width, height, 1, new Float32Array((width + 1) * (height + 1)), new Uint8Array(width * height));
}

function meshes(group: THREE.Group): THREE.Mesh[] {
  return group.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh);
}

function triangleCount(group: THREE.Group): number {
  return meshes(group).reduce((sum, m) => sum + (m.geometry.index?.count ?? 0) / 3, 0);
}

describe('TerrainMeshBuilder', () => {
  const builder = new TerrainMeshBuilder();

  it('uses 32-tile chunks', () => {
    expect(TERRAIN_MESH_CONFIG.chunkSize).toBe(32);
  });

  it('splits a 64 x 64 map into 4 chunks', () => {
    const group = builder.build(flatMap(64, 64));
    expect(meshes(group)).toHaveLength(4);
    expect(group.children).toHaveLength(4);
    expect(triangleCount(group)).toBe(64 * 64 * 2);
  });

  it('makes smaller edge chunks for a 40 x 40 map', () => {
    const group = builder.build(flatMap(40, 40));
    expect(meshes(group)).toHaveLength(4);
    expect(triangleCount(group)).toBe(40 * 40 * 2);
  });

  it('covers non-square maps', () => {
    const group = builder.build(flatMap(70, 10));
    expect(meshes(group)).toHaveLength(3);
    expect(triangleCount(group)).toBe(70 * 10 * 2);
  });

  it('shares one material between all chunks', () => {
    const all = meshes(builder.build(flatMap(64, 64)));
    for (const mesh of all) expect(mesh.material).toBe(all[0].material);
  });

  it('places chunk vertices at world tile positions', () => {
    const all = meshes(builder.build(flatMap(40, 40)));
    let maxX = 0;
    let maxZ = 0;
    for (const mesh of all) {
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox as THREE.Box3;
      maxX = Math.max(maxX, box.max.x + mesh.position.x);
      maxZ = Math.max(maxZ, box.max.z + mesh.position.z);
    }
    expect(maxX).toBe(40);
    expect(maxZ).toBe(40);
  });
});

describe('TerrainMeshBuilder data', () => {
  const builder = new TerrainMeshBuilder();

  function hillyMap(): GameMap {
    const w = 40;
    const h = 36;
    const heights = new Float32Array((w + 1) * (h + 1)).map((_, i) => ((i * 7919) % 13) / 4);
    const tiles = new Uint8Array(w * h).map((_, i) => i % 4);
    return new GameMap(w, h, 3, heights, tiles);
  }

  it('gives the same geometry from chunk data as build does', () => {
    const map = hillyMap();
    const direct = meshes(builder.build(map));
    const data = builder.buildData(map);
    const copied = data.map((c) => structuredClone(c));
    const viaData = meshes(builder.fromData(copied));
    expect(viaData).toHaveLength(direct.length);
    for (let i = 0; i < direct.length; i++) {
      for (const name of ['position', 'color', 'normal', 'rock', 'surface']) {
        expect(Array.from(viaData[i].geometry.getAttribute(name).array)).toEqual(
          Array.from(direct[i].geometry.getAttribute(name).array),
        );
      }
    }
  });

  it('builds plain typed arrays, one chunk per block, row by row', () => {
    const data = builder.buildData(hillyMap());
    expect(data).toHaveLength(4);
    for (const chunk of data) {
      expect(chunk.positions).toBeInstanceOf(Float32Array);
      expect(chunk.normals.length).toBe(chunk.positions.length);
      expect(chunk.colors.length / 4).toBe(chunk.positions.length / 3);
      expect(chunk.rocks.length).toBe(chunk.colors.length);
    }
    expect(data[1].positions[0]).toBe(32);
  });

  it('gives every vertex the shares of the ground around its corner', () => {
    const tiles = new Uint8Array(144).fill(TileType.Grass);
    for (let y = 0; y < 12; y++) for (let x = 6; x < 12; x++) tiles[y * 12 + x] = TileType.Rock;
    const [chunk] = builder.buildData(new GameMap(12, 12, 1, new Float32Array(169).fill(3), tiles));
    const surface = (x: number, z: number): number[] => {
      for (let i = 0; i < chunk.positions.length / 3; i++) {
        if (chunk.positions[i * 3] === x && chunk.positions[i * 3 + 2] === z) return Array.from(chunk.surfaces.slice(i * 4, i * 4 + 4));
      }
      throw new Error('no such vertex');
    };
    expect(surface(0, 6)).toEqual([255, 0, 0, 0]);
    expect(surface(12, 6)).toEqual([0, 255, 0, 0]);
    expect(surface(6, 6)).toEqual([128, 128, 0, 0]);
  });

  it('leaves no gap or fold between plain and rugged tiles: every inner edge has a triangle on both sides', () => {
    const heights = new Float32Array(21 * 21).map((_, i) => 6 + (((i * 7919) % 13) / 4) * (i % 21 > 8 ? 1 : 0));
    const [chunk] = builder.buildData(new GameMap(20, 20, 5, heights, new Uint8Array(400).fill(TileType.Rock)));
    expect(chunk.indices.length / 3).toBeGreaterThan(20 * 20 * 2);
    const edges = new Set<string>();
    const at = (i: number): [number, number] => [chunk.positions[i * 3], chunk.positions[i * 3 + 2]];
    for (let t = 0; t < chunk.indices.length; t += 3) {
      const [a, b, c] = [chunk.indices[t], chunk.indices[t + 1], chunk.indices[t + 2]];
      const [p, q, r] = [at(a), at(b), at(c)];
      // Counter-clockwise seen from above, and never a line.
      expect((q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1])).toBeGreaterThan(0);
      for (const edge of [[a, b], [b, c], [c, a]]) edges.add(edge.join());
    }
    for (const edge of edges) {
      const [a, b] = edge.split(',').map(Number);
      const [p, q] = [at(a), at(b)];
      const outer = [0, 1].some((k) => p[k] === q[k] && (p[k] === 0 || p[k] === 20));
      if (!outer) expect(edges.has(`${b},${a}`), `edge ${p} to ${q}`).toBe(true);
    }
  });
});
