// GLSL for the terrain's fine detail: per-pixel patterns over the per-corner colours, chosen by the tile's surface (its
// tile type) — grass blades, straw and soil flecks, sand grain, rock cracks, broken limestone blocks, and the rusty iron bog
// with its pools. Patterns fade out where a screen pixel covers too much ground for them, so far terrain never shimmers.

/** Declarations added to the vertex shader: the surface attribute and the ground position for the fragment shader. */
export const TERRAIN_DETAIL_VERTEX_HEAD = /* glsl */ `
attribute vec2 surface;
varying float vSurface;
varying float vStrength;
varying vec2 vGround;
`;

/** Added after the vertex shader's `begin_vertex`: terrain vertices are already in world coordinates. */
export const TERRAIN_DETAIL_VERTEX_BODY = /* glsl */ `
vSurface = surface.x;
vStrength = surface.y;
vGround = position.xz;
`;

/** Declarations and pattern functions added to the fragment shader. */
export const TERRAIN_DETAIL_FRAGMENT_HEAD = /* glsl */ `
varying float vSurface;
varying float vStrength;
varying vec2 vGround;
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
  vec2 w = fwidth(vGround) * freq;
  return 1.0 - smoothstep(0.3, 0.85, max(w.x, w.y));
}

vec3 tdGrass(vec3 base, vec2 p) {
  float clump = tdNoise(p * 1.7);
  float blades = tdNoise(vec2(p.x * 9.0 + p.y * 2.5, p.y * 3.0 - p.x * 1.2));
  float v = 1.0 + 0.13 * (blades - 0.5) * tdFade(9.0) + 0.14 * (clump - 0.5) * tdFade(1.7);
  vec3 c = base * v * mix(vec3(1.0), vec3(0.93, 1.06, 0.9), smoothstep(0.55, 0.85, clump));
  float fleck = tdHash(floor(p * 6.0));
  // Round flecks, not whole grid cells.
  float near = tdFade(6.0) * step(length(fract(p * 6.0) - 0.5), 0.32);
  c = mix(c, mix(base, detailStraw, 0.5), step(0.982, fleck) * 0.6 * near);
  return mix(c, base * 0.78, step(fleck, 0.02) * near);
}

vec3 tdSand(vec3 base, vec2 p) {
  float grain = tdHash(floor(p * 10.0)) - 0.5;
  float ripple = tdNoise(vec2(p.x * 2.0 + p.y * 0.6, p.y * 5.0));
  return base * (1.0 + 0.1 * grain * tdFade(10.0) + 0.07 * (ripple - 0.5) * tdFade(5.0));
}

vec3 tdRock(vec3 base, vec2 p) {
  float crack = 1.0 - smoothstep(0.0, 0.05, abs(tdNoise(p * 2.2) - 0.5));
  float grain = tdHash(floor(p * 8.0)) - 0.5;
  return base * (1.0 + 0.12 * grain * tdFade(8.0)) * (1.0 - 0.38 * crack * tdFade(2.2));
}

// Broken limestone: irregular blocks (the cells of a jittered grid), each its own shade, with dark cracks between them.
vec3 tdQuarry(vec3 base, vec2 p) {
  vec2 q = p * 1.8;
  vec2 cell = floor(q);
  float d1 = 9.0;
  float d2 = 9.0;
  vec2 nearest = cell;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 id = cell + vec2(float(x), float(y));
      vec2 at = id + 0.2 + 0.6 * vec2(tdHash(id), tdHash(id + 17.0));
      float d = length(q - at);
      if (d < d1) { d2 = d1; d1 = d; nearest = id; }
      else if (d < d2) d2 = d;
    }
  }
  float crack = (1.0 - smoothstep(0.04, 0.11, d2 - d1)) * tdFade(1.8);
  float grain = tdNoise(p * 9.0) - 0.5;
  vec3 c = base * (0.86 + 0.28 * tdHash(nearest)) * (1.0 + 0.12 * grain * tdFade(9.0));
  return mix(c, base * 0.55, crack * 0.7);
}

// The iron bog: peat with reed tufts, rust-red ground around dark pools that carry an orange film of bog iron.
vec3 tdIron(vec3 base, vec2 p) {
  float wet = 0.7 * tdNoise(p * 1.4 + 7.0) + 0.3 * tdNoise(p * 3.3);
  float pool = smoothstep(0.63, 0.67, wet);
  float rim = smoothstep(0.52, 0.63, wet) * (1.0 - pool);
  float grain = tdHash(floor(p * 8.0)) - 0.5;
  vec3 c = base * (1.0 + 0.14 * grain * tdFade(8.0));
  c = mix(c, detailRust * (0.8 + 0.4 * tdNoise(p * 6.0)), rim * 0.6);
  float reed = step(0.92, tdHash(floor(p * 7.0) + 3.0)) * step(length(fract(p * 7.0) - 0.5), 0.3);
  c = mix(c, detailReed, reed * (1.0 - pool) * tdFade(7.0) * 0.7);
  float film = smoothstep(0.55, 0.85, tdNoise(vec2(p.x * 4.0, p.y * 7.0) + 11.0));
  vec3 water = mix(detailPool, detailRust, film * 0.45);
  return mix(c, water, pool * 0.9);
}
`;

/** Added after the fragment shader's `color_fragment`: replaces the vertex colour with the detailed one. */
export const TERRAIN_DETAIL_FRAGMENT_BODY = /* glsl */ `
{
  int detailKind = int(vSurface + 0.5);
  vec3 detailBase = diffuseColor.rgb;
  vec3 detail = detailBase;
  if (detailKind == 1) detail = tdSand(detailBase, vGround);
  else if (detailKind == 2) detail = tdGrass(detailBase, vGround);
  else if (detailKind == 3) detail = tdRock(detailBase, vGround);
  else if (detailKind == 4) detail = tdQuarry(detailBase, vGround);
  else if (detailKind == 5) detail = tdIron(detailBase, vGround);
  // Full detail inside an area of one ground; it fades out towards a corner shared with other ground.
  diffuseColor.rgb = mix(detailBase, detail, smoothstep(0.25, 0.95, vStrength));
}
`;
