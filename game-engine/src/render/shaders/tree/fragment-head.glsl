// Added before the trees' fragment shader: the patterns of leaves and bark.

uniform float leafScale;
uniform float barkScale;
uniform float patchScale;
uniform float crownLeft;
#include "./varyings.glsl"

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
