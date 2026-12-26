// Added before the buildings' fragment shader: `finishShade` is the brightness of a surface of one kind (see `surfaceOf`) at a point.

#include "./varyings.glsl"

float fleck(vec2 cell) {
  vec3 a = fract(cell.xyx * vec3(0.1031, 0.1030, 0.0973));
  a += dot(a, a.yzx + 33.33);
  return fract((a.x + a.y) * a.z) - 0.5;
}

float finishShade(vec2 p, float kind) {
  float pixel = max(fwidth(p.x), fwidth(p.y));
  float clarity = 1.0 - smoothstep(0.035, 0.12, pixel);
  float fine = 1.0 - smoothstep(0.009, 0.035, pixel);
  float grain = fleck(floor(p * 46.0)) * fine;
  float shade = 0.12 * grain;
  if (kind > 0.5 && kind < 3.5) {
    // Stagger the joints. Dark lower lips and light upper edges suggest overlapping courses.
    bool stone = kind < 1.5;
    bool straw = kind > 2.5;
    vec2 size = stone ? vec2(0.39, 0.184) : straw ? vec2(0.115, 0.24) : vec2(0.175, 0.156);
    vec2 q = p / size;
    q.x += 0.5 * mod(floor(q.y), 2.0);
    float variation = fleck(floor(q));
    vec2 edge = fract(q);
    vec2 gap = min(edge, 1.0 - edge) * size;
    float joint = min(gap.x, gap.y);
    float width = 0.005 + 0.42 * pixel;
    float seam = 1.0 - smoothstep(0.0, width * 1.8, joint);
    float lip = 1.0 - smoothstep(0.0, 0.18, edge.y);
    shade += variation * (stone ? 0.32 : 0.49) + 0.29 * lip;
    shade -= seam * (straw ? 0.22 : 0.62) * min(1.0, 0.013 / width);
    if (straw) shade += 0.46 * fine * fleck(floor(p * vec2(52.0, 3.0)));
  } else if (kind > 3.5 && kind < 5.5) {
    vec2 wood = kind > 4.5 ? p.yx : p;
    wood.y += 0.009 * sin(wood.x * 11.0 + wood.y * 19.0);
    shade += 0.4 * fine * fleck(floor(wood * vec2(3.0, 55.0)));
    shade += 0.33 * fleck(floor(wood * vec2(0.6, 8.0)));
  } else if (kind > 5.5 && kind < 6.5) {
    shade += 0.22 * cos(p.x * 28.0 + 0.4 * sin(p.y * 4.0)) + grain * 0.4;
  } else if (kind > 6.5) {
    vec2 rock = vec2(p.x, p.y + p.x * 0.29 + 0.03 * sin(p.x * 13.0));
    shade += 0.55 * fleck(floor(rock * vec2(4.0, 8.0))) + 0.52 * grain;
  }
  return (1.0 + clarity * shade) * mix(0.71, 1.0, smoothstep(0.0, 0.36, vHeight));
}
