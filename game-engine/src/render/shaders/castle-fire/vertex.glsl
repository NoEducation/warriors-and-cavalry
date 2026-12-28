// The fire of a fallen castle: moves one puff (a flame, a spark, smoke or dust) through its short life again and again,
// for as long as its building burns. Used by PuffMesh.

attribute vec4 place;  // x, the floor, z, and how far up the standing building it starts
attribute vec4 span;   // seconds: there from, there until, its building comes down; and what it is (PuffKind)
attribute vec2 nature; // its size, and its own rhythm in [0, 1)
uniform float time;
#include "./varyings.glsl"
#include <fog_pars_vertex>

// Linear colours: they look much lighter on the screen.
const vec3 HEART = vec3(1.0, 0.66, 0.14);
const vec3 TONGUE = vec3(1.0, 0.2, 0.012);
const vec3 TIP = vec3(0.36, 0.022, 0.004);

void main() {
  float size = nature.x;
  float chance = nature.y;
  float kind = span.w;
  float age = time - span.x;
  float left = span.y - time;
  bool there = age > 0.0 && left > 0.0;
  // What burns up on the walls comes down with them.
  float down = clamp((time - span.z) / COLLAPSE, 0.0, 1.0);
  vec3 from = place.xyz + vec3(0.0, place.w * (1.0 - down * down), 0.0);
  float turn = chance * 40.0;
  vec3 ball = position;
  vec3 way = vec3(0.0);
  float grown = 0.0;
  vec4 color = vec4(0.0);

  if (kind < 0.5) {
    // A flame: a teardrop that shoots up, narrows and cools from pale yellow to dark red.
    float power = min(1.0, age / GROWTH) * min(1.0, left / FADE);
    // The fire leaps as the building comes down.
    power *= 1.0 + 0.8 * smoothstep(0.0, 0.5, down) * (1.0 - smoothstep(0.0, 3.0, time - span.z - COLLAPSE));
    float life = fract(time * (1.1 + 0.6 * chance) + chance * 17.0);
    grown = size * power * sin(3.1416 * sqrt(life));
    ball.xz *= 0.85 - 0.75 * ball.y * step(0.0, ball.y);
    ball.y *= ball.y > 0.0 ? 3.0 : 1.0;
    // The tips lick to and fro.
    ball.x += 0.35 * max(position.y, 0.0) * sin(time * 9.0 + turn);
    way = vec3(0.22 * sin(time * 5.0 + turn), 1.5 * life * (0.35 + 0.65 * power), 0.22 * cos(time * 4.3 + turn)) * vec3(life, 1.0, life);
    way.x += 0.25 * life * life;
    float cool = clamp(0.75 * life + 0.38 * position.y + 0.02, 0.0, 1.0);
    color = vec4(mix(mix(HEART, TONGUE, smoothstep(0.05, 0.45, cool)), TIP, smoothstep(0.55, 1.0, cool)), 1.0);
  } else if (kind < 1.5) {
    // A spark: whirls high up and goes out; a shower of them flies off when the building comes down.
    float life = fract(time * (0.35 + 0.25 * chance) + chance * 23.0);
    float burst = smoothstep(0.0, 0.4, down) * (1.0 - smoothstep(1.0, 4.0, time - span.z));
    grown = size * (1.0 - life) * (1.0 + burst);
    way = vec3(sin(life * 9.0 + turn) * (0.4 + burst) + life * 1.3, life * (3.4 + 2.2 * chance), cos(life * 8.0 + turn) * (0.4 + burst));
    color = vec4(mix(HEART, TONGUE, life), 1.0);
  } else if (kind < 2.5) {
    // Smoke: rises, swells, leans with the wind and thins out.
    float life = fract(time * (0.13 + 0.06 * chance) + chance * 11.0);
    float power = smoothstep(0.0, 4.0, age) * smoothstep(0.0, 12.0, left);
    grown = size * (0.4 + 1.5 * life) * (0.5 + 0.5 * power);
    way = vec3(life * life * 3.2 + 0.3 * sin(turn), 0.7 + life * 6.5, 0.3 * cos(turn) + life * 0.5);
    float shade = 0.022 + 0.05 * life + 0.014 * position.y;
    // Lit from below by the fire while it is still low.
    vec3 glow = vec3(0.4, 0.08, 0.008) * (1.0 - smoothstep(0.0, 0.3, life)) * max(0.0, 0.5 - 0.5 * position.y) * min(1.0, left / 20.0);
    color = vec4(vec3(shade) * vec3(1.05, 1.0, 0.95) + glow, 0.8 * power * smoothstep(0.0, 0.12, life) * (1.0 - life));
  } else {
    // Dust: one low cloud that rolls out as the building hits the ground.
    float life = clamp(age / (span.y - span.x), 0.0, 1.0);
    float spread = 1.0 - (1.0 - life) * (1.0 - life);
    from.y = place.y;
    grown = size * (0.35 + 1.1 * spread);
    way = vec3(cos(turn) * 1.7 * spread, 0.15 + 0.5 * spread, sin(turn) * 1.7 * spread);
    color = vec4(vec3(0.13, 0.1, 0.07) * (0.8 + 0.3 * position.y), 0.8 * smoothstep(0.0, 0.08, life) * (1.0 - life));
  }

  float spin = time * 0.7 * (chance - 0.5) + turn;
  ball.xz = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * ball.xz;
  vColor = color;
  vec4 mvPosition = viewMatrix * vec4(from + way + ball * grown, 1.0);
  // On a ball the way out from its middle is the way its surface faces.
  vFacing = kind < 1.5 ? 1.0 : normalize(mat3(viewMatrix) * ball).z;
  gl_Position = projectionMatrix * mvPosition;
  // Off the screen, all corners in one place: nothing is drawn.
  if (!there) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <fog_vertex>
}
