// GLSL for mountain rock: crags, tilted beds of stone, cracks, grain and patchy snow, patterned in three dimensions so
// steep faces never stretch. Besides a colour it gives a bump height, which bends the light over the same shapes.
// Uses `tdHash` and `tdFade` of `terrain-detail-shader.ts`.

/** Pattern functions for the fragment shader; `tdRock` is the one to call. Needs the uniforms declared here. */
export const ROCK_DETAIL_FRAGMENT_HEAD = /* glsl */ `
uniform vec3 detailSnow;
uniform vec3 detailMoss;
uniform float detailSnowLine;

float tdHash3(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float tdNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  vec2 e = vec2(1.0, 0.0);
  vec4 low = vec4(tdHash3(i), tdHash3(i + e.xyy), tdHash3(i + e.yxy), tdHash3(i + e.xxy));
  vec4 high = vec4(tdHash3(i + e.yyx), tdHash3(i + e.xyx), tdHash3(i + e.yxx), tdHash3(i + e.xxx));
  vec4 z = mix(low, high, u.z);
  vec2 y = mix(z.xy, z.zw, u.y);
  return mix(y.x, y.y, u.x);
}

// Turns the finer patterns off the tiles' axes, or their noise cells would line up into squares.
const mat3 TD_TURN = mat3(0.80, 0.36, -0.48, -0.60, 0.48, -0.64, 0.0, 0.80, 0.60);

// Like tdFade, for patterns in three dimensions.
float tdFade3(float freq) {
  vec3 w = fwidth(vWorld) * freq;
  return 1.0 - smoothstep(0.3, 0.9, max(w.x, max(w.y, w.z)));
}

// The beds of stone, tilted and bent: whole numbers are the seams between them.
float tdBeds(vec3 p, float big, float mid) {
  return (p.y + 0.22 * p.x - 0.13 * p.z + 1.5 * big + 0.4 * mid) / 0.85;
}

// The four noises the rock is made of, coarse to fine; the finest two only where they can be seen.
vec4 tdRockNoise(vec3 p, bool close) {
  vec3 q = TD_TURN * p;
  vec2 coarse = vec2(tdNoise3(p * vec3(0.6, 0.7, 0.6)), tdNoise3(q * 1.6 + 7.0));
  return vec4(coarse, close ? vec2(tdNoise3(q * 4.1 + 3.0), tdNoise3(q.yzx * 9.1 + 1.0)) : vec2(0.5));
}

// The rock's height out of its smooth face at 'p' with noises 'n': crags, beds that lean out over an undercut, and broken
// edges down to a hand's breadth. 'fade' is how much of the crags, the beds and the broken edges can be seen.
float tdRockBump(vec3 p, vec4 n, vec3 fade) {
  float layer = fract(tdBeds(p, n.x, n.y));
  float ledge = smoothstep(0.0, 0.7, layer) * (1.0 - smoothstep(0.84, 1.0, layer));
  vec3 ridges = 1.0 - abs(2.0 * n.yzw - 1.0);
  return 0.5 * n.x + 0.34 * ridges.x * fade.x + 0.16 * ledge * fade.y + (0.11 * ridges.y + 0.045 * ridges.z) * fade.z;
}

// The rock of colour 'base' at world point 'p' whose smooth ground faces 'up' (1 flat, 0 a wall). Writes how its bump
// height changes over one pixel to the right and one up, measured on the pattern itself, so it has no blocky steps.
vec3 tdRock(vec3 base, vec3 p, float up, out vec2 bump) {
  float steep = 1.0 - smoothstep(0.6, 0.9, up);
  vec3 fade = vec3(tdFade3(1.6), tdFade3(2.6) * steep, tdFade3(4.1));
  bool close = fade.z > 0.0;
  vec4 n = tdRockNoise(p, close);
  float big = n.x;
  float mid = n.y;
  float small = n.z;
  float grain = n.w;
  float fGrain = tdFade3(9.1);

  float bed = tdBeds(p, big, mid);
  float undercut = 1.0 - smoothstep(0.0, 0.2, fract(bed));
  float crag = 1.0 - abs(2.0 * mid - 1.0);
  // Upright joints, broken off here and there.
  float joints = steep * fade.z;
  float joint = joints > 0.0 ? tdNoise3(p * vec3(2.9, 0.7, 2.9) + 13.0) : 0.0;
  float crack = (1.0 - smoothstep(0.0, 0.045, abs(joint - 0.5))) * smoothstep(0.42, 0.62, small) * joints;
  float shade = 1.0 + 0.34 * (big - 0.5) + 0.3 * (crag - 0.6) * fade.x + 0.24 * (small - 0.5) * fade.z + 0.22 * (grain - 0.5) * fGrain;
  shade *= 1.0 + 0.3 * (tdHash(vec2(floor(bed), 3.0)) - 0.5) * fade.y;
  shade *= 1.0 - 0.34 * undercut * fade.y - 0.38 * crack;
  vec3 c = base * shade;
  // Moss and dry turf hold on wherever the rock lies flat enough, up to the snow.
  float moss = smoothstep(0.74, 0.92, up + 0.3 * (mid - 0.5)) * smoothstep(0.42, 0.62, 0.6 * big + 0.4 * small);
  c = mix(c, detailMoss * shade, 0.5 * moss * (1.0 - smoothstep(detailSnowLine - 3.0, detailSnowLine, p.y)));
  // Snow lies on ledges and gentle slopes, frayed at its lower edge, and softens what is under it.
  float high = p.y - detailSnowLine + 2.2 * (big - 0.5) + 1.2 * (mid - 0.5) + 0.8 * (small - 0.5);
  float snow = smoothstep(-0.25, 0.35, high) * smoothstep(0.5, 0.68, up + 0.25 * (mid - 0.5) + 0.12 * (small - 0.5));
  vec3 right = p + dFdx(vWorld);
  vec3 above = p + dFdy(vWorld);
  bump = vec2(tdRockBump(right, tdRockNoise(right, close), fade), tdRockBump(above, tdRockNoise(above, close), fade));
  bump = (bump - tdRockBump(p, n, fade)) * (1.0 - 0.7 * snow);
  return mix(c, detailSnow * (0.94 + 0.12 * small), snow);
}
`;

/** Added after the fragment shader's normal is known: bends it over the bump's change per pixel, `tdBump` (Mikkelsen's method). */
export const ROCK_DETAIL_FRAGMENT_NORMAL = /* glsl */ `
{
  vec3 bumpX = dFdx(-vViewPosition);
  vec3 bumpY = dFdy(-vViewPosition);
  vec3 r1 = cross(bumpY, normal);
  vec3 r2 = cross(normal, bumpX);
  float det = dot(bumpX, r1);
  vec3 slope = sign(det) * (tdBump.x * r1 + tdBump.y * r2);
  // Limited, so a fold in the ground seen edge-on cannot throw the light anywhere.
  float limit = 1.3 * abs(det) / max(length(slope), 1e-9);
  normal = normalize(abs(det) * normal - slope * min(1.0, limit));
}
`;
