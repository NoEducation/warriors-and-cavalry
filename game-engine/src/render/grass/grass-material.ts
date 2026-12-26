// The material of the meadow plants: lit like the ground, swaying in gusts, and shrinking away with distance from the
// point the camera looks at, so the edge of the drawn grass never shows.
import * as THREE from 'three';
import fragmentNormal from '../shaders/grass/fragment-normal.glsl';
import vertexBody from '../shaders/grass/vertex-body.glsl';
import vertexHead from '../shaders/grass/vertex-head.glsl';
import vertexNormal from '../shaders/grass/vertex-normal.glsl';

/** Values shared by every meadow material, set once per frame. */
export interface GrassUniforms {
  /** Seconds of wind so far. */
  readonly wind: { value: number };
  /** The point the camera looks at (x, z). */
  readonly focus: { value: THREE.Vector2 };
  /** Distance from the focus where plants are gone, and their height (0..1) before that. */
  readonly reach: { value: number };
  readonly grow: { value: number };
}

/** Fresh uniforms: no grass until the camera is near. */
export function createGrassUniforms(): GrassUniforms {
  return { wind: { value: 0 }, focus: { value: new THREE.Vector2() }, reach: { value: 1 }, grow: { value: 0 } };
}

/** Makes the plants' material, driven by `uniforms`. The caller owns and disposes it. */
export function createGrassMaterial(uniforms: GrassUniforms): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader): void => {
    Object.assign(shader.uniforms, { grassWind: uniforms.wind, grassFocus: uniforms.focus, grassReach: uniforms.reach, grassGrow: uniforms.grow });
    shader.vertexShader = (vertexHead + shader.vertexShader)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexBody}`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>\n${vertexNormal}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', fragmentNormal);
  };
  material.customProgramCacheKey = (): string => 'grass';
  return material;
}
