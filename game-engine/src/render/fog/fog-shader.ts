// GLSL of the fog-of-war pass: finds the spot on the map behind every pixel of the drawn scene and shows it as it is,
// dims it (explored, out of sight) or paints the chart over it (unexplored). Used by FogOfWarPass.
import { CHART_GLSL } from './chart-shader';

export const FOG_VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const FOG_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D sceneColor;
uniform highp sampler2D sceneDepth;
uniform sampler2D fogMap;
uniform sampler2D chartMap;
uniform mat4 toWorld;
uniform vec3 eye;
uniform vec2 mapSize;
uniform float sheetHeight;
uniform float coastRange;
uniform vec3 hazeColor;
uniform vec2 hazeRange;
uniform vec3 dimTint;
uniform float strength;
varying vec2 vUv;
${CHART_GLSL}

// Where the ray through this pixel meets the level y = height; far ahead when it never does.
vec3 onLevel(vec3 dir, float height) {
  float t = dir.y < -1e-4 ? (height - eye.y) / dir.y : 2000.0;
  return eye + dir * clamp(t, 0.0, 2000.0);
}

// Explored (x) and in sight (y) around p, softened over the neighbouring tiles; past the map's edge the chart returns.
vec2 fogAt(vec2 p) {
  vec2 sum = 2.0 * texture2D(fogMap, p / mapSize).rg;
  for (int i = 0; i < 6; i++) {
    float a = float(i) * 1.0472;
    sum += texture2D(fogMap, (p + 1.5 * vec2(cos(a), sin(a))) / mapSize).rg;
  }
  vec2 past = max(max(-p, p - mapSize), 0.0);
  return sum / 8.0 * (1.0 - smoothstep(4.0, 26.0, length(past)));
}

void main() {
  vec3 color = texture2D(sceneColor, vUv).rgb;
  float depth = texture2D(sceneDepth, vUv).r;
  vec4 world = toWorld * vec4(vec3(vUv, depth) * 2.0 - 1.0, 1.0);
  vec3 spot = world.xyz / world.w;
  vec3 dir = normalize(spot - eye);
  // The sea leaves no depth: stand on its surface, not on the seabed or the far plane behind it.
  if (spot.y < 0.0 || depth >= 1.0) spot = onLevel(dir, 0.0);
  vec2 fog = mix(vec2(1.0), fogAt(spot.xz), strength);

  float grey = dot(color, vec3(0.3, 0.59, 0.11));
  vec3 remembered = mix(color, vec3(grey), 0.6) * dimTint;
  color = mix(remembered, color, smoothstep(0.1, 0.9, fog.y));

  vec3 sheet = onLevel(dir, sheetHeight);
  // The derivatives are taken for every pixel, before any branch.
  float pixel = max(length(dFdx(sheet.xz)), length(dFdy(sheet.xz)));
  if (fog.x < 0.999) {
    float ragged = fog.x + (chartNoise(spot.xz * 0.45) - 0.5) * 0.34 + (chartNoise(spot.xz * 1.7) - 0.5) * 0.16;
    float paper = 1.0 - smoothstep(0.46, 0.54, ragged);
    float singe = smoothstep(0.16, 0.5, ragged);
    vec3 chart = chartColor(sheet.xz, min(pixel, 8.0));
    chart *= 1.0 - 0.5 * singe * singe;
    float haze = smoothstep(hazeRange.x, hazeRange.y, distance(eye, sheet));
    chart = mix(chart, hazeColor, haze);
    // The land next to the sheet lies in its shadow.
    color *= 1.0 - 0.45 * (1.0 - smoothstep(0.54, 0.95, ragged));
    color = mix(color, chart, paper);
  }
  gl_FragColor = vec4(color, 1.0);
}
`;
