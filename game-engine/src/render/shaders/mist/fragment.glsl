// Mountain mist: a soft round bank broken into wisps by moving value noise; transparent near its rim and near the camera.
// Used by MountainMist.

uniform vec3 mistColor;
uniform float opacity;
uniform float time;
uniform float drift;
uniform float fadeNear;
uniform float fadeFar;
#include "./varyings.glsl"
#include <fog_pars_fragment>

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  float r = length(vUv);
  if (r > 1.0) discard;
  float body = 1.0 - smoothstep(0.15, 1.0, r);
  vec2 p = vWorldXz * 0.18 + vec2(time * drift * 0.18 + vPhase, vPhase * 0.7);
  float wisps = 0.55 * noise(p) + 0.3 * noise(p * 2.3 + 7.0) + 0.15 * noise(p * 5.1 - 3.0);
  float alpha = opacity * body * smoothstep(0.25, 0.75, wisps);
  alpha *= smoothstep(fadeNear, fadeFar, vCameraDistance);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(mistColor, alpha);
  #include <colorspace_fragment>
  #include <fog_fragment>
}
