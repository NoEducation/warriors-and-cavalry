// Added before the figures' fragment shader: the noise their wear is made of.

#include "./varyings.glsl"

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
