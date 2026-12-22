// The material of people and animals: smooth Lambert over vertex colours, worn per pixel. Mottled dirt and fine
// weave follow the surface, and what faces the ground is darker, so cloth and hide do not look like clean plastic.
import * as THREE from 'three';

const VERTEX_HEAD = /* glsl */ `
varying vec3 vWorn;
varying float vUnder;
`;

const VERTEX_BODY = /* glsl */ `
vWorn = position;
vUnder = normal.y;
`;

const FRAGMENT_HEAD = /* glsl */ `
varying vec3 vWorn;
varying float vUnder;

float wornHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

float wornNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 near = vec4(wornHash(i), wornHash(i + vec3(1, 0, 0)), wornHash(i + vec3(0, 1, 0)), wornHash(i + vec3(1, 1, 0)));
  vec4 far = vec4(wornHash(i + vec3(0, 0, 1)), wornHash(i + vec3(1, 0, 1)), wornHash(i + vec3(0, 1, 1)), wornHash(i + vec3(1, 1, 1)));
  vec4 z = mix(near, far, f.z);
  return mix(mix(z.x, z.y, f.x), mix(z.z, z.w, f.x), f.y);
}
`;

const FRAGMENT_BODY = /* glsl */ `
{
  // Fades out when a figure is only a few pixels tall, so distant armies do not shimmer.
  float close = 1.0 - smoothstep(0.004, 0.02, max(max(fwidth(vWorn.x), fwidth(vWorn.y)), fwidth(vWorn.z)));
  float blotch = wornNoise(vWorn * 26.0 + 40.0) - 0.5;
  float grain = wornNoise(vWorn * vec3(150.0, 230.0, 150.0) + 90.0) - 0.5;
  diffuseColor.rgb *= 1.0 + close * (0.34 * blotch + 0.2 * grain);
  diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(-0.9, 0.25, vUnder));
}
`;

/** Makes the material for figures drawn from vertex-coloured parts. The caller owns and disposes it. */
export function createFigureMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader): void => {
    shader.vertexShader = (VERTEX_HEAD + shader.vertexShader).replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX_BODY}`);
    shader.fragmentShader = (FRAGMENT_HEAD + shader.fragmentShader).replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT_BODY}`);
  };
  material.customProgramCacheKey = (): string => 'figure';
  return material;
}
