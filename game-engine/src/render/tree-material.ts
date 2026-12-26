// The trees' one material: lit vertex colours, with leaf and bark grain per pixel and crowns that sway in the wind.
import * as THREE from 'three';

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

const VERTEX_HEAD = /* glsl */ `
attribute float foliage;
uniform float treeWind;
uniform float treeSway;
varying vec3 vTreeSpot;
varying float vFoliage;
`;

const VERTEX_BODY = /* glsl */ `#include <begin_vertex>
vTreeSpot = position;
vFoliage = foliage;
#ifdef USE_INSTANCING
  // Gusts cross the forest; the leaves of one tree flutter a little out of step.
  vec2 stem = instanceMatrix[3].xz;
  float gust = sin(treeWind * 1.2 - stem.x * 0.35 - stem.y * 0.2) + 0.35 * sin(treeWind * 3.1 + stem.y * 1.7 + position.x * 4.0);
  transformed.xz += treeSway * foliage * foliage * gust * vec2(1.0, 0.5);
#endif
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform float leafScale;
uniform float barkScale;
uniform float patchScale;
varying vec3 vTreeSpot;
varying float vFoliage;

float treeHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

/** Leaves round p: brightness of the nearest one in x, how close its middle is in y. */
vec2 leafAt(vec3 p) {
  vec3 cell = floor(p - 0.5);
  float nearest = 9.0;
  float tone = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 c = cell + vec3(i & 1, (i >> 1) & 1, i >> 2);
    float a = treeHash(c);
    float b = treeHash(c + 17.3);
    vec3 d = c + 0.5 + 0.6 * vec3(a - 0.5, b - 0.5, fract(a * 7.0 + b * 3.0) - 0.5) - p;
    float far = dot(d, d);
    if (far < nearest) {
      nearest = far;
      tone = fract(a * 5.0 + b);
    }
  }
  return vec2(tone, 1.0 - smoothstep(0.05, 0.5, nearest));
}

float treeNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(treeHash(i), treeHash(i + vec3(1, 0, 0)), f.x), mix(treeHash(i + vec3(0, 1, 0)), treeHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(treeHash(i + vec3(0, 0, 1)), treeHash(i + vec3(1, 0, 1)), f.x), mix(treeHash(i + vec3(0, 1, 1)), treeHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
`;

const FRAGMENT_BODY = /* glsl */ `#include <color_fragment>
{
  // Grain finer than a pixel would only flicker, so it fades out with distance.
  float pixel = length(fwidth(vTreeSpot));
  if (vFoliage > 0.0) {
    float seen = 1.0 - smoothstep(0.35, 1.1, pixel * leafScale);
    float patches = 1.0 - smoothstep(0.35, 1.1, pixel * patchScale);
    diffuseColor.rgb *= mix(1.0, 0.7 + 0.6 * treeNoise(vTreeSpot * patchScale), patches);
    if (seen > 0.0) {
      // Hanging leaves: taller than wide. Each has its own shade, and dark gaps lie between them.
      vec2 leaf = leafAt(vTreeSpot * leafScale * vec3(1.0, 0.75, 1.0));
      diffuseColor.rgb *= mix(1.0, (0.7 + 0.75 * leaf.x) * (0.6 + 0.5 * leaf.y), seen);
    }
  } else {
    float seen = 1.0 - smoothstep(0.35, 1.1, pixel * barkScale);
    diffuseColor.rgb *= mix(1.0, 0.65 + 0.7 * treeNoise(vTreeSpot * vec3(barkScale, 3.0, barkScale)), seen);
    // White birch bark is crossed by short black scars.
    float scar = smoothstep(0.58, 0.68, treeNoise(vTreeSpot * vec3(7.0, 16.0, 7.0))) * smoothstep(0.2, 0.32, vColor.r);
    diffuseColor.rgb *= 1.0 - 0.8 * scar;
  }
}
`;

/** Makes the material, swaying with `wind` (seconds of wind so far). The caller owns and disposes it. */
export function createTreeMaterial(wind: { value: number }): THREE.MeshLambertMaterial {
  const c = TREE_MATERIAL_CONFIG;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader): void => {
    Object.assign(shader.uniforms, {
      treeWind: wind,
      treeSway: { value: c.sway },
      leafScale: { value: c.leafScale },
      barkScale: { value: c.barkScale },
      patchScale: { value: c.patchScale },
    });
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace('#include <begin_vertex>', VERTEX_BODY);
    shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader.replace('#include <color_fragment>', FRAGMENT_BODY);
  };
  material.customProgramCacheKey = (): string => 'tree';
  return material;
}
