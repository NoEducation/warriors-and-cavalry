// The terrain's one material: Lambert over vertex colours, with the per-pixel ground of `terrain-detail-shader.ts`,
// its bump, and the light baked into the vertices.
import * as THREE from 'three';
import { ROCK_DETAIL_FRAGMENT_NORMAL } from './rock-detail-shader';
import { TERRAIN_LOOK_CONFIG } from './terrain-color';
import {
  TERRAIN_DETAIL_FRAGMENT_BODY,
  TERRAIN_DETAIL_FRAGMENT_HEAD,
  TERRAIN_DETAIL_FRAGMENT_LIGHT,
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
  /** Moss and dry turf on flat rock. */
  moss: 0x4d5230,
});

/**
 * Makes the terrain material. Its geometry needs the attributes of `TerrainChunkData`: `color` (with sunlight as its
 * fourth value), `rock` (with sky light as its fourth) and `surface`, next to position and normal. The caller owns the
 * material and disposes it with the terrain.
 */
export function createTerrainMaterial(): THREE.MeshLambertMaterial {
  const c = TERRAIN_DETAIL_CONFIG;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const uniforms = {
    detailStraw: { value: new THREE.Color(c.straw) },
    detailRust: { value: new THREE.Color(c.rust) },
    detailPool: { value: new THREE.Color(c.pool) },
    detailReed: { value: new THREE.Color(c.reed) },
    detailMoss: { value: new THREE.Color(c.moss) },
    detailSnow: { value: new THREE.Color(TERRAIN_LOOK_CONFIG.snow) },
    detailSnowLine: { value: TERRAIN_LOOK_CONFIG.snowLine },
  };
  material.onBeforeCompile = (shader): void => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = (TERRAIN_DETAIL_VERTEX_HEAD + shader.vertexShader).replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n${TERRAIN_DETAIL_VERTEX_BODY}`,
    );
    shader.fragmentShader = (TERRAIN_DETAIL_FRAGMENT_HEAD + shader.fragmentShader)
      .replace('#include <color_fragment>', TERRAIN_DETAIL_FRAGMENT_BODY)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${ROCK_DETAIL_FRAGMENT_NORMAL}`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${TERRAIN_DETAIL_FRAGMENT_LIGHT}`);
  };
  material.customProgramCacheKey = (): string => 'terrain-detail';
  return material;
}
