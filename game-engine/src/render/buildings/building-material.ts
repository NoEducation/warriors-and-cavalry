import * as THREE from 'three';
import fragmentBody from '../shaders/building/fragment-body.glsl';
import fragmentHead from '../shaders/building/fragment-head.glsl';
import vertexBody from '../shaders/building/vertex-body.glsl';
import vertexHead from '../shaders/building/vertex-head.glsl';
import { SHAPE_COLORS as C } from './shape-parts';

/** Select the surface before per-piece brightness variation is applied. */
export function surfaceOf(color: number): number {
  switch (color) {
    case C.stone: case C.darkStone: case C.foundation: return 1;
    case C.hutRoof: return 2;
    case C.straw: case C.oldThatch: case C.rottenThatch: case C.ridgeStraw: return 3;
    case C.darkTimber: case C.timber: case C.logs: case C.oldWood: case C.oldBoard: return 4;
    case C.door: return 5;
    case C.bareEarth: return 6;
    case C.ore: case C.rustOre: case C.cutStone: case C.darkCutStone: case C.rubble: case C.dressedStone: return 7;
    default: return 0;
  }
}

/** One lit material per merged model, with procedural detail that fades as it becomes subpixel. */
export function buildingMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  material.onBeforeCompile = (shader): void => {
    shader.vertexShader = vertexHead + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexBody}`);
    shader.fragmentShader = fragmentHead + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${fragmentBody}`);
  };
  material.customProgramCacheKey = (): string => 'building-detail';
  return material;
}
