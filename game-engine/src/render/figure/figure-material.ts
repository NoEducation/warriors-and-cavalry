// The material of people and animals: smooth Lambert over vertex colours, worn per pixel. Mottled dirt and fine
// weave follow the surface, and what faces the ground is darker, so cloth and hide do not look like clean plastic.
import * as THREE from 'three';
import fragmentBody from '../shaders/figure/fragment-body.glsl';
import fragmentHead from '../shaders/figure/fragment-head.glsl';
import vertexBody from '../shaders/figure/vertex-body.glsl';
import vertexHead from '../shaders/figure/varyings.glsl';

/** Makes the material for figures drawn from vertex-coloured parts. The caller owns and disposes it. */
export function createFigureMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader): void => {
    shader.vertexShader = (vertexHead + shader.vertexShader).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexBody}`);
    shader.fragmentShader = (fragmentHead + shader.fragmentShader).replace('#include <color_fragment>', `#include <color_fragment>\n${fragmentBody}`);
  };
  material.customProgramCacheKey = (): string => 'figure';
  return material;
}
