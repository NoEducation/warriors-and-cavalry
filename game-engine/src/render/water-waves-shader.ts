// GLSL for the motion of the sea: noise, and the slope and height of its waves at a point.

/** Needs `uniform float time`. Defines `noise` and `waves`. */
export const WATER_WAVES_GLSL = /* glsl */ `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Adds one train of waves running along dir to sum (slope in xy, height in z): long troughs and sharp crests. Waves
// near or below the size of a pixel are left out, as they would only flicker.
void train(inout vec3 sum, vec2 p, vec2 dir, float size, float steep, float pixel) {
  float seen = 1.0 - smoothstep(0.12, 0.4, pixel / size);
  if (seen <= 0.0) return;
  float k = 6.2832 / size;
  float phase = dot(dir, p) * k - time * 1.9 * sqrt(k);
  // The waves of a train come in short stretches side by side, never as lines across the whole sea.
  vec2 along = vec2(dot(dir, p), dot(vec2(-dir.y, dir.x), p));
  steep *= smoothstep(0.25, 0.8, noise(along / (size * vec2(1.3, 1.2)) + size - vec2(time * 0.12, 0.0))) * 1.9;
  float crest = exp(1.3 * (sin(phase) - 1.0));
  sum += seen * steep * vec3(dir * crest * cos(phase) * 1.9, (crest - 0.45) * 0.8);
}

/** Slope (xy) of the sea at p, and how far (about -0.5 to 1) it stands above or below its mean (z). */
vec3 waves(vec2 p, float pixel) {
  // Slow, wide noise bends the crests and gathers the waves in groups, so no pattern repeats.
  vec2 bend = vec2(noise(p * 0.07 + time * 0.02), noise(p * 0.07 + 37.0 - time * 0.02)) * 3.0;
  float group = 0.55 + 0.9 * noise(p * 0.045 - time * 0.05);
  // Seen from high up or far away the swells sink into an even, glittering surface.
  group *= mix(1.0, 0.4, smoothstep(0.12, 0.45, pixel));
  vec2 q = p + bend;
  vec3 sum = vec3(0.0);
  train(sum, q, vec2(0.92, 0.39), 9.5, 0.13 * group, pixel);
  train(sum, q, vec2(0.45, 0.89), 6.1, 0.16 * group, pixel);
  train(sum, q + bend, vec2(0.97, -0.24), 4.1, 0.16 * group, pixel);
  train(sum, q - bend, vec2(0.36, 0.93), 2.7, 0.16 * group, pixel);
  train(sum, p + bend * 0.6, vec2(0.80, -0.60), 1.7, 0.14 * group, pixel);
  // Wind ripples: the slope of two noises sliding over each other.
  float seen = 1.0 - smoothstep(0.1, 0.4, pixel);
  if (seen > 0.0) {
    // Turned away from each other and from the map's axes, so the grid of the noise never shows.
    const mat2 turnA = mat2(0.8, 0.6, -0.6, 0.8);
    const mat2 turnB = mat2(0.45, -0.893, 0.893, 0.45);
    vec2 a = turnA * (p + bend * 0.3) * 1.9 + vec2(time * 0.7, time * 0.35);
    vec2 b = turnB * (p - bend * 0.2) * 4.3 - vec2(time * 0.5, -time * 0.9);
    const float e = 0.25;
    float na = noise(a);
    float nb = noise(b);
    // A vector times a matrix turns the slope back.
    sum.xy += seen * 0.15 * (vec2(noise(a + vec2(e, 0.0)) - na, noise(a + vec2(0.0, e)) - na) / e) * turnA;
    sum.xy += seen * 0.16 * (vec2(noise(b + vec2(e, 0.0)) - nb, noise(b + vec2(0.0, e)) - nb) / e) * turnB;
  }
  return sum;
}
`;
