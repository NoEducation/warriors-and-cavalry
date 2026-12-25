// The terrain's meshes, built from a GameMap in square chunks: `TerrainChunkBuilder` computes each chunk's vertex data
// (in a worker when there is one), and this wraps it in geometry that shares the one terrain material.
import * as THREE from 'three';
import type { GameMap } from '../sim/game-map';
import { TerrainChunkBuilder, type TerrainChunkData } from './terrain-chunk-builder';
import { createTerrainMaterial } from './terrain-material';

export type { TerrainChunkData } from './terrain-chunk-builder';

/** Terrain mesh tuning. */
export const TERRAIN_MESH_CONFIG = Object.freeze({
  /** Tiles per chunk side. Chunks let three.js skip the parts of the map outside the view. */
  chunkSize: 32,
});

export class TerrainMeshBuilder {
  /**
   * Builds one mesh per TERRAIN_MESH_CONFIG.chunkSize x TERRAIN_MESH_CONFIG.chunkSize block of tiles (edge chunks may be smaller), all sharing
   * one material, with vertices in world coordinates. Call once per map; the caller owns the group and disposes it.
   * Does not mutate the map.
   */
  public build(map: GameMap): THREE.Group {
    return this.fromData(this.buildData(map));
  }

  /**
   * Computes the vertex data of every chunk of `map`, row by row, without making GPU objects; the slow part of
   * `build`, safe to run in a worker. Does not mutate the map.
   */
  public buildData(map: GameMap): TerrainChunkData[] {
    const size = TERRAIN_MESH_CONFIG.chunkSize;
    const builder = new TerrainChunkBuilder(map);
    const chunks: TerrainChunkData[] = [];
    for (let y0 = 0; y0 < map.height; y0 += size) {
      for (let x0 = 0; x0 < map.width; x0 += size) {
        chunks.push(builder.build({ x0, y0, width: Math.min(size, map.width - x0), height: Math.min(size, map.height - y0) }));
      }
    }
    return chunks;
  }

  /** Wraps chunk data from `buildData` in one mesh per chunk, sharing one material. The caller owns and disposes the group. */
  public fromData(chunks: readonly TerrainChunkData[]): THREE.Group {
    const group = new THREE.Group();
    const material = createTerrainMaterial();
    for (const chunk of chunks) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(chunk.positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(chunk.normals, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(chunk.colors, 4, true));
      geometry.setAttribute('rock', new THREE.BufferAttribute(chunk.rocks, 4, true));
      geometry.setAttribute('surface', new THREE.BufferAttribute(chunk.surfaces, 4, true));
      geometry.setIndex(new THREE.BufferAttribute(chunk.indices, 1));
      geometry.computeBoundingSphere();
      group.add(new THREE.Mesh(geometry, material));
    }
    return group;
  }
}
