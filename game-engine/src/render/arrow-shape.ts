// One unlit, vertex-coloured mesh per volley. The point faces local +z, along the flight tangent.
import * as THREE from 'three';
import { profileGeometry } from './figure-profile';

const SHAFT = 0.034;
const MIN_PIXELS = 1.35;

/** A tapered wake, red and ivory flights, golden shaft and dark-edged steel point. */
export function arrowGeometry(): THREE.BufferGeometry {
  return profileGeometry({
    sides: 6,
    rings: [
      [-0.86, 0.001, 0.001, 0xe9a64a],
      [-0.48, 0.029, 0.029, 0xffdc83],
      [-0.33, 0.036, 0.036, 0x9e3621],
      [-0.32, 0.079, 0.079, 0xfff8d4],
      [-0.19, SHAFT, SHAFT, 0x422911],
      [-0.14, SHAFT, SHAFT, 0xffe59b],
      [0.19, SHAFT, SHAFT, 0x2d251c],
      [0.22, 0.08, 0.08, 0x2d251c],
      [0.26, 0.06, 0.06, 0xfff9df],
      [0.34, 0.001, 0.001, 0xfff9df],
    ],
  }).rotateX(Math.PI / 2);
}

/** Keep the shaft legible in the low-resolution buffer without making close-up arrows bulky. */
export function arrowMaterial(): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  const size = new THREE.Vector2();
  const bufferHeight = { value: 1 };
  material.onBeforeRender = (renderer): void => {
    bufferHeight.value = renderer.getDrawingBufferSize(size).y;
  };
  material.onBeforeCompile = (shader): void => {
    shader.uniforms.arrowBufferHeight = bufferHeight;
    shader.vertexShader = 'uniform float arrowBufferHeight; attribute float trailLength;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float depth = -(modelViewMatrix * instanceMatrix[3]).z;
       float pixel = 2.0 * depth / (projectionMatrix[1][1] * arrowBufferHeight);
       transformed.xy *= clamp(pixel * ${MIN_PIXELS / SHAFT}, 1.0, 7.0);
       transformed.z *= clamp(pixel * 7.0, 1.0, 1.8);
       transformed.z = max(transformed.z, -trailLength);`,
    );
  };
  material.customProgramCacheKey = (): string => 'arrow-size';
  return material;
}
