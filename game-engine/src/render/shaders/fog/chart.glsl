// The chart: old paper with an inked coast, sea strokes along it and small drawn mountains, all worked out from `chartMap`,
// so the pen lines stay sharp at every zoom. Colours are display (sRGB) values.
// `chartColor(p, pixel)` is the sheet at tile position `p`, where one pixel is `pixel` tiles wide.
// Needs the uniforms `chartMap`, `mapSize` and `coastRange`.

const vec3 PAPER = vec3(0.70, 0.60, 0.43);
const vec3 PAPER_SEA = vec3(0.60, 0.545, 0.43);
const vec3 STAIN = vec3(0.50, 0.38, 0.23);
const vec3 INK = vec3(0.20, 0.13, 0.075);

float chartHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float chartNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(chartHash(i), chartHash(i + vec2(1.0, 0.0)), f.x),
    mix(chartHash(i + vec2(0.0, 1.0)), chartHash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// A pen line width tiles wide at distance d from it, never thinner than a pixel.
float pen(float d, float width, float pixel) {
  float w = max(width, pixel * 0.9);
  return 1.0 - smoothstep(w * 0.5, w * 0.5 + pixel, abs(d));
}

float segment(vec2 p, vec2 a, vec2 b) {
  vec2 ab = b - a;
  return length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0));
}

// One drawn mountain in every cell of a jittered grid that has rock under it: two slopes and strokes on the shaded side.
float mountains(vec2 p, float cell, float salt, float pixel) {
  vec2 id = floor(p / cell);
  vec2 jitter = vec2(chartHash(id + salt), chartHash(id + salt + 7.7)) - 0.5;
  vec2 foot = (id + 0.5 + jitter * 0.22) * cell;
  float rock = texture2D(chartMap, foot / mapSize).g;
  if (rock < 0.3) return 0.0;
  float size = cell * mix(0.24, 0.36, smoothstep(0.3, 0.8, rock)) * (0.85 + 0.3 * chartHash(id + salt + 3.1));
  vec2 q = (p - foot) / size;
  q += (vec2(chartNoise(p * 1.3 + salt), chartNoise(p * 1.3 + salt + 40.0)) - 0.5) * 0.12;
  float px = pixel / size;
  vec2 peak = vec2(jitter.x * 0.5, -0.95);
  float ink = pen(segment(q, peak, vec2(-1.0, 0.7)), 0.07, px);
  ink = max(ink, pen(segment(q, peak, vec2(1.05, 0.75)), 0.1, px));
  for (int i = 0; i < 3; i++) {
    float t = 0.2 + 0.24 * float(i);
    vec2 from = mix(peak, vec2(1.05, 0.75), t);
    ink = max(ink, 0.75 * pen(segment(q, from, from + vec2(-0.16, 0.42 + 0.16 * float(i))), 0.045, px));
  }
  return ink * (1.0 - smoothstep(0.3, 0.75, px));
}

vec3 chartColor(vec2 p, float pixel) {
  // An unsteady hand: every line wanders a little.
  vec2 drawn = p + (vec2(chartNoise(p * 0.21), chartNoise(p * 0.21 + 50.0)) - 0.5) * 3.0
    + (vec2(chartNoise(p * 0.9), chartNoise(p * 0.9 + 20.0)) - 0.5) * 0.7;
  vec2 past = max(max(-p, p - mapSize), 0.0);
  float coast = (texture2D(chartMap, drawn / mapSize).r * 2.0 - 1.0) * coastRange - length(past);

  float blotch = 0.6 * chartNoise(p * 0.035) + 0.4 * chartNoise(p * 0.13 + 9.0);
  float fibre = (chartNoise(p * vec2(0.6, 5.0)) + chartNoise(p * vec2(5.0, 0.6)) - 1.0) * 0.5;
  vec3 paper = mix(PAPER, PAPER_SEA, smoothstep(0.4, -0.4, coast));
  paper = mix(paper, STAIN, 0.42 * smoothstep(0.5, 0.95, blotch));
  paper *= 1.0 + 0.09 * fibre * (1.0 - smoothstep(0.2, 0.8, pixel));
  // The sheet was folded: a faint crease every so often.
  vec2 fold = abs(fract(p / 128.0 + 0.5) - 0.5) * 128.0;
  paper *= 1.0 - 0.13 * (1.0 - smoothstep(0.0, 0.9 + pixel, min(fold.x, fold.y)));

  float ink = 0.95 * pen(coast, 0.28, pixel);
  ink = max(ink, 0.55 * pen(coast + 1.5, 0.16, pixel));
  ink = max(ink, 0.38 * pen(coast + 3.3, 0.14, pixel));
  ink = max(ink, 0.24 * pen(coast + 5.6, 0.12, pixel));
  ink = max(ink, 0.85 * mountains(p, 9.0, 0.0, pixel));
  ink = max(ink, 0.7 * mountains(p + 4.5, 9.0, 31.0, pixel));
  // The pen runs dry here and there.
  ink *= 0.72 + 0.28 * chartNoise(p * 2.3);
  return mix(paper, INK, ink);
}
