// The trees' one material: lit vertex colours, with leaf and bark grain per pixel and crowns that sway in the wind
// and thin out over soldiers.
import * as THREE from 'three';
import fragmentBody from './shaders/tree/fragment-body.glsl';
import fragmentFade from './shaders/tree/fragment-fade.glsl';
import fragmentHead from './shaders/tree/fragment-head.glsl';
import vertexBody from './shaders/tree/vertex-body.glsl';
import vertexHead from './shaders/tree/vertex-head.glsl';
import { TREE_FADE_CONFIG, type TreeFade } from './tree-fade';

/** Tree surface tuning. Frozen; tune by editing the source. */
export const TREE_MATERIAL_CONFIG = Object.freeze({
  /** Grain of the leaves and the bark, per world unit. */
  leafScale: 12,
  /** Lighter and darker patches of a crown, which still show from afar. */
  patchScale: 3.4,
  barkScale: 14,
  /** How far a treetop sways, in world units. */
  sway: 0.05,
});

/** Makes the material, swaying with `wind` (seconds of wind so far) and as thin as `fade` says. The caller owns and disposes it. */
export function createTreeMaterial(wind: { value: number }, fade: TreeFade): THREE.MeshLambertMaterial {
  const c = TREE_MATERIAL_CONFIG;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader): void => {
    Object.assign(shader.uniforms, {
      treeWind: wind,
      treeSway: { value: c.sway },
      treeFade: { value: fade.texture },
      crownLeft: { value: TREE_FADE_CONFIG.crownLeft },
      leafScale: { value: c.leafScale },
      barkScale: { value: c.barkScale },
      patchScale: { value: c.patchScale },
    });
    shader.vertexShader = vertexHead + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexBody}`);
    shader.fragmentShader = fragmentHead + shader.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${fragmentFade}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${fragmentBody}`);
  };
  material.customProgramCacheKey = (): string => 'tree';
  return material;
}
