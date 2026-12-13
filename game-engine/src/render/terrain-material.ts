// The terrain's one material: flat-shaded Lambert over vertex colours, with the per-pixel detail of
// `terrain-detail-shader.ts` drawn on top by surface.
import * as THREE from 'three';
import {
  TERRAIN_DETAIL_FRAGMENT_BODY,
  TERRAIN_DETAIL_FRAGMENT_HEAD,
  TERRAIN_DETAIL_VERTEX_BODY,
  TERRAIN_DETAIL_VERTEX_HEAD,
} from './terrain-detail-shader';

/** Colours of the terrain detail, in sRGB hex. Tune by editing these values. */
export const TERRAIN_DETAIL_CONFIG = Object.freeze({
  /** Dry straw flecks in the grass. */
  straw: 0x9c8a52,
  /** Rust-red bog iron around the pools of iron ore ground, and the film on their water. */
  rust: 0xa4502a,
  /** Dark peaty water of the bog pools. */
  pool: 0x3a4842,
  /** Reed tufts in the bog. */
  reed: 0x3c4a22,
});

/**
 * Makes the terrain material. Its geometry needs a two-component `surface` attribute (the tile type and its corner
 * share, see `TerrainChunkData.surfaces`) next to position, normal and colour. The caller owns the material and disposes it with the terrain.
 */
export function createTerrainMaterial(): THREE.MeshLambertMaterial {
  const c = TERRAIN_DETAIL_CONFIG;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const uniforms = {
    detailStraw: { value: new THREE.Color(c.straw) },
    detailRust: { value: new THREE.Color(c.rust) },
    detailPool: { value: new THREE.Color(c.pool) },
    detailReed: { value: new THREE.Color(c.reed) },
  };
  material.onBeforeCompile = (shader): void => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = (TERRAIN_DETAIL_VERTEX_HEAD + shader.vertexShader).replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n${TERRAIN_DETAIL_VERTEX_BODY}`,
    );
    shader.fragmentShader = (TERRAIN_DETAIL_FRAGMENT_HEAD + shader.fragmentShader).replace(
      '#include <color_fragment>',
      `#include <color_fragment>\n${TERRAIN_DETAIL_FRAGMENT_BODY}`,
    );
  };
  material.customProgramCacheKey = (): string => 'terrain-detail';
  return material;
}
