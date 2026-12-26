// Added before the terrain's fragment shader: per-pixel patterns over the per-corner colours - grass blades and straw, sand
// grain, broken limestone blocks, the rusty iron bog with its pools - and the rock that breaks through them. Patterns fade
// out where a screen pixel covers too much ground for them, so far terrain never shimmers.

#include "./varyings.glsl"
uniform vec3 detailStraw;
uniform vec3 detailRust;
uniform vec3 detailPool;
uniform vec3 detailReed;

float tdHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float tdNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = mix(tdHash(i), tdHash(i + vec2(1.0, 0.0)), u.x);
  float b = mix(tdHash(i + vec2(0.0, 1.0)), tdHash(i + vec2(1.0, 1.0)), u.x);
  return mix(a, b, u.y);
}

// 1 where a pattern of 'freq' cells per tile is large on screen, 0 where a pixel spans most of a cell.
float tdFade(float freq) {
  vec2 w = fwidth(vWorld.xz) * freq;
  return 1.0 - smoothstep(0.3, 0.85, max(w.x, w.y));
}

// Short strokes lying every way, 'freq' cells per tile: the look of grass blades seen from above, -0.5 to 0.5.
float tdBlades(vec2 p, float freq) {
  // Gone well before a stroke is a pixel wide, or the strokes would crawl like worms.
  vec2 w = fwidth(p) * freq;
  float near = 1.0 - smoothstep(0.08, 0.22, max(w.x, w.y));
  if (near <= 0.0) return 0.0;
  vec2 q = p * freq;
  vec2 cell = floor(q);
  float angle = 6.2832 * tdHash(cell);
  vec2 along = vec2(cos(angle), sin(angle));
  vec2 d = fract(q) - 0.5;
  float across = abs(dot(d, vec2(-along.y, along.x)) + 0.12 * dot(d, along) * dot(d, along) * 4.0);
  float stroke = (1.0 - smoothstep(0.05, 0.16, across)) * (1.0 - smoothstep(0.3, 0.5, length(d)));
  return stroke * (tdHash(cell + 31.0) - 0.35) * near;
}

vec3 tdGrass(vec3 base, vec2 p) {
  // Every layer lies at its own angle, or the noise cells would line up into squares.
  vec2 turned = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8);
  vec2 skewed = vec2(p.x * 0.45 + p.y * 0.89, p.y * 0.45 - p.x * 0.89);
  float clump = 0.6 * tdNoise(turned * 1.3) + 0.4 * tdNoise(skewed * 2.9 + 4.0);
  float tuft = 0.4 * tdNoise(skewed * 5.3 + 9.0) + 0.35 * tdNoise(p * 9.7) + 0.25 * tdNoise(turned * 19.0);
  float blades = tdBlades(p, 7.0) + tdBlades(turned + 3.7, 9.0) + tdBlades(p.yx + 8.1, 12.0) + tdBlades(turned.yx + 5.3, 15.0);
  float v = 1.0 + 0.55 * blades + 0.2 * (clump - 0.5) * tdFade(2.0) + 0.42 * (tuft - 0.5) * tdFade(8.0);
  vec3 c = base * v * mix(vec3(1.0), vec3(0.92, 1.06, 0.88), smoothstep(0.5, 0.85, clump));
  return mix(c, detailStraw * v, 0.14 * smoothstep(0.55, 0.85, tuft) * tdFade(8.0));
}

vec3 tdSand(vec3 base, vec2 p) {
  float grain = tdNoise(p * 14.0) - 0.5 + 0.6 * (tdNoise(p * 31.0) - 0.5);
  float ripple = tdNoise(vec2(p.x * 2.0 + p.y * 0.6, p.y * 5.0));
  return base * (1.0 + 0.12 * grain * tdFade(14.0) + 0.07 * (ripple - 0.5) * tdFade(5.0));
}

#include "./deposits.glsl"
#include "./rock.glsl"

// Loose stones lying in 'share' of the cells of a grid: 1 on a stone, with its rounded height in 'bump'.
float tdStones(vec2 p, float freq, float share, out float bump) {
  vec2 cell = floor(p * freq);
  vec2 at = 0.3 + 0.4 * vec2(tdHash(cell + 5.0), tdHash(cell + 23.0));
  float size = 0.12 + 0.2 * tdHash(cell + 41.0);
  float d = length((fract(p * freq) - at) * vec2(1.0, 0.8 + 0.5 * tdHash(cell + 53.0))) / size;
  float there = step(tdHash(cell + 11.0), share) * tdFade(freq * 1.6);
  bump = there * max(0.0, 1.0 - d * d) * size / freq;
  return there * (1.0 - smoothstep(0.75, 1.0, d));
}
