// GLSL for the ground of deposits: the broken limestone of quarry ground and the rusty bog of iron ore.
// Uses `tdHash`, `tdNoise`, `tdFade` and the uniforms of `terrain-detail-shader.ts`.

/** Pattern functions for the fragment shader: `tdQuarry` and `tdIron` turn a base colour at a ground point into the detailed one. */
export const DEPOSIT_DETAIL_FRAGMENT_HEAD = /* glsl */ `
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
