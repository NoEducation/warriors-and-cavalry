// The material of the meadow plants: lit like the ground, swaying in gusts, and shrinking away with distance from the
// point the camera looks at, so the edge of the drawn grass never shows.
import * as THREE from 'three';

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
    shader.vertexShader = `uniform float grassWind;\nuniform vec2 grassFocus;\nuniform float grassReach;\nuniform float grassGrow;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      vec2 plant = instanceMatrix[3].xz;
      float standing = grassGrow * (1.0 - smoothstep(0.72, 1.0, distance(plant, grassFocus) / grassReach));
      float gust = sin(grassWind * 1.6 - plant.x * 0.9 - plant.y * 0.5) + 0.4 * sin(grassWind * 3.7 + plant.y * 2.1 + plant.x * 1.3);
      transformed *= standing;
      transformed.xz += 0.16 * gust * position.y * position.y * standing;`)
      // Both faces of a blade are lit from the sky.
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\ntransformedNormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
  };
  material.customProgramCacheKey = (): string => 'grass';
  return material;
}
