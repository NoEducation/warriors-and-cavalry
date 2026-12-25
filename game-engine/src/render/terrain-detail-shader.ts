// GLSL for the terrain: per-pixel patterns over the per-corner colours, mixed by how much of each ground lies around —
// grass blades and straw, sand grain, broken limestone blocks, the rusty iron bog with its pools — and the rock of
// `rock-detail-shader.ts` breaking through it in patches. Patterns fade out where a screen pixel covers too much
// ground for them, so far terrain never shimmers.
import { ROCK_DETAIL_FRAGMENT_HEAD } from './rock-detail-shader';

/** Declarations added to the vertex shader: the surface attribute and the ground position for the fragment shader. */
export const TERRAIN_DETAIL_VERTEX_HEAD = /* glsl */ `
attribute vec4 rock;
attribute vec4 surface;
varying vec4 vRock;
varying vec4 vSurface;
varying vec3 vWorld;
varying float vUp;
`;

/** Added after the vertex shader's `begin_vertex`: terrain vertices are already in world coordinates. */
export const TERRAIN_DETAIL_VERTEX_BODY = /* glsl */ `
vRock = rock;
vSurface = surface;
vWorld = position;
vUp = normal.y;
`;

/** Declarations and pattern functions added to the fragment shader. */
export const TERRAIN_DETAIL_FRAGMENT_HEAD = /* glsl */ `
varying vec4 vRock;
varying vec4 vSurface;
varying vec3 vWorld;
varying float vUp;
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
${ROCK_DETAIL_FRAGMENT_HEAD}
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
`;

/** Added after the fragment shader's `color_fragment`: the ground's colour from its shares, and `tdBump` for the normal. */
export const TERRAIN_DETAIL_FRAGMENT_BODY = /* glsl */ `
vec2 tdBump = vec2(0.0);
{
  vec2 p = vWorld.xz;
  vec3 base = vColor.rgb;
  float sand = 1.0 - dot(vSurface, vec4(1.0));
  vec3 ground = base;
  if (sand > 0.02) ground = mix(ground, tdSand(base, p), smoothstep(0.1, 0.8, sand));
  if (vSurface.x > 0.02) ground = mix(ground, tdGrass(base, p), smoothstep(0.1, 0.8, vSurface.x));
  if (vSurface.z > 0.02) ground = mix(ground, tdQuarry(base, p), smoothstep(0.2, 0.8, vSurface.z));
  if (vSurface.w > 0.02) ground = mix(ground, tdIron(base, p), smoothstep(0.2, 0.8, vSurface.w));

  float share = vSurface.y;
  if (share > 0.004) {
    // In front of the rock: dusty, trodden ground and fallen stones, thicker towards it.
    float ragged = 0.6 * tdNoise(p * 0.9 + 2.0) + 0.4 * tdNoise(p * 2.7);
    float foot = smoothstep(0.0, 0.5, share + 0.3 * (ragged - 0.5) * smoothstep(0.0, 0.15, share));
    ground = mix(ground, mix(ground, vRock.rgb * 1.15, 0.6), foot);
    float bumpA;
    float bumpB;
    float stone = max(tdStones(p, 1.9, 0.6 * foot, bumpA), tdStones(p.yx + 3.7, 3.4, 0.7 * foot, bumpB));
    ground = mix(ground, vRock.rgb * (1.1 + 0.3 * tdHash(floor(p * 1.9))), stone);
    float bump = max(bumpA, bumpB);
    tdBump = vec2(dFdx(bump), dFdy(bump));
    // The rock itself breaks through where its share, moved by noise, passes a half.
    float edge = 4.0 * share * (1.0 - share);
    float reach = share + 0.75 * edge * (ragged - 0.5);
    float through = smoothstep(0.36, 0.6, reach);
    if (through > 0.0) {
      vec2 rockBump;
      vec3 rockColor = tdRock(vRock.rgb, vWorld, vUp, rockBump);
      ground = mix(ground, rockColor, through);
      tdBump = mix(tdBump, rockBump, through);
    }
  }
  diffuseColor.rgb = ground;
}
`;

/** Added after the lights are summed: the sun and the sky reach only as much of the ground as the baked light says. */
export const TERRAIN_DETAIL_FRAGMENT_LIGHT = /* glsl */ `
reflectedLight.directDiffuse *= vColor.a;
reflectedLight.indirectDiffuse *= vRock.a;
`;
