// GLSL of the fog-of-war pass: finds the spot on the map behind every pixel of the drawn scene, lights it by the hour and
// the torches (the scene itself is always drawn in daylight), and shows it so,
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
uniform sampler2D torchLight;
uniform vec3 hourLight;
uniform float darkness;
uniform float time;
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

// The picture by the light of the hour: moonlight takes the colours, torches give them back; mist drifts over low land.
vec3 lit(vec3 day, vec3 spot, bool sky) {
  vec4 torch = texture2D(torchLight, vUv);
  // Where many torches stand together their light levels off instead of burning the picture out.
  torch.rgb /= 1.0 + 0.62 * torch.r;
  torch.a /= 1.0 + 1.2 * torch.a;
  float warm = clamp(torch.r, 0.0, 1.0);
  float grey = dot(day, vec3(0.3, 0.59, 0.11));
  vec3 color = mix(day, vec3(grey), 0.35 * darkness * (1.0 - warm));
  vec3 light = hourLight + torch.rgb * darkness;
  color *= light;
  if (darkness > 0.0 && !sky) {
    vec2 drift = spot.xz + time * vec2(0.35, 0.16);
    float bank = chartNoise(drift * 0.07) * 0.65 + chartNoise(drift * 0.19 - time * 0.03) * 0.35;
    float low = 1.0 - smoothstep(1.5, 4.5, spot.y);
    color = mix(color, vec3(0.3) * light, 0.34 * darkness * low * smoothstep(0.42, 0.8, bank));
  }
  return color + vec3(1.0, 0.52, 0.18) * torch.a * darkness;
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

  color = lit(color, spot, depth >= 1.0 && dir.y >= -1e-4);

  float grey = dot(color, vec3(0.3, 0.59, 0.11));
  // Darker still at night, so the edge of sight shows in the moonlight too.
  vec3 remembered = mix(color, vec3(grey), 0.6) * dimTint * (1.0 - 0.3 * darkness);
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
    chart = mix(chart, hazeColor, haze) * mix(vec3(1.0), hourLight, 0.55);
    // The land next to the sheet lies in its shadow.
    color *= 1.0 - 0.45 * (1.0 - smoothstep(0.54, 0.95, ragged));
    color = mix(color, chart, paper);
  }
  gl_FragColor = vec4(color, 1.0);
}
`;
