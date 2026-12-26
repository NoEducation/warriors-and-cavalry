// GLSL for the sea surface: colour by depth, waves that mirror the sky and glitter in the sun, light on the shallow
// seabed, breakers and foam at the shore, and the scene's fog. Used by WaterLayer.
import { WATER_WAVES_GLSL } from './water-waves-shader';

/** Passes the world position and the sea-texture coordinate to the fragment shader. */
export const WATER_VERTEX_SHADER = /* glsl */ `
uniform vec2 mapSize;
varying vec3 vWorld;
varying vec2 vSeaUv;
#include <fog_pars_vertex>

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  // Corner (cx, cy) is texel (cx, cy) of a (width + 1) x (height + 1) texture: sample texel centres.
  vSeaUv = (world.xz + 0.5) / (mapSize + 1.0);
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

/** Draws the sea from the sea texture (depth in red, distance to the shore in green); `time` drives every motion. */
export const WATER_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D seaMap;
uniform vec2 mapSize;
uniform float time;
uniform float landDepth;
uniform float maxDepth;
uniform float maxShore;
uniform vec3 shallowColor;
uniform vec3 midColor;
uniform vec3 deepColor;
uniform vec3 foamColor;
uniform vec3 openSeaColor;
uniform vec2 openSeaBlend;
uniform float openSeaWobble;
uniform vec3 skyLow;
uniform vec3 skyHigh;
uniform vec3 sunGlint;
uniform vec3 sunDirection;
varying vec3 vWorld;
varying vec2 vSeaUv;
#include <fog_pars_fragment>
${WATER_WAVES_GLSL}

/** Signed distance from p to the map's rectangle: negative inside (to the nearest edge), positive outside. */
float mapEdgeDistance(vec2 p) {
  vec2 outside = max(vec2(0.0), max(-p, p - mapSize));
  float inside = min(min(p.x, p.y), min(mapSize.x - p.x, mapSize.y - p.y));
  return length(outside) > 0.0 ? length(outside) : -inside;
}

/** The net of light that waves throw on a shallow seabed. */
float lightNet(vec2 p) {
  p += 0.6 * vec2(noise(p * 0.9 + time * 0.5), noise(p * 0.9 + 9.0 - time * 0.4));
  float a = abs(noise(p * 1.5 + time * 0.25) - 0.5);
  float b = abs(noise(p * 1.9 - time * 0.3 + 21.0) - 0.5);
  return pow(1.0 - min(1.0, 3.2 * min(a, b) + 1.1 * max(a, b)), 3.0);
}

void main() {
  vec2 p = vWorld.xz;
  float pixel = max(length(dFdx(p)), length(dFdy(p)));
  // Past the map edges lies open, deep sea (the map's own border is already forced deep, so there is no seam).
  bool onMap = p.x >= 0.0 && p.y >= 0.0 && p.x <= mapSize.x && p.y <= mapSize.y;
  vec2 sea = texture2D(seaMap, vSeaUv).rg;
  float depth = onMap ? mix(landDepth, maxDepth, sea.r) : maxDepth;
  float shore = onMap ? sea.g * maxShore : maxShore;
  // How far into the open ocean this point is: 0 near the island, 1 well past the map edge. Noise bends the band so
  // the rectangle of the map never shows as a line.
  float wobble = (noise(p / 90.0) + 0.5 * noise(p / 31.0 + 13.0) - 0.75) * 2.0 * openSeaWobble;
  float openSea = smoothstep(openSeaBlend.x, openSeaBlend.y, mapEdgeDistance(p) + wobble);

  // Waves die down where the water is too shallow to carry them.
  vec3 wave = waves(p, pixel) * mix(0.35, 1.0, smoothstep(0.1, 2.2, depth));
  vec3 normal = normalize(vec3(-wave.x, 1.0, -wave.y));
  vec3 view = normalize(cameraPosition - vWorld);

  vec3 color = mix(shallowColor, midColor, smoothstep(0.0, 1.5, depth));
  color = mix(color, deepColor, smoothstep(1.3, 5.0, depth));
  color = mix(color, openSeaColor, openSea * smoothstep(3.0, 5.5, depth));
  // Wave sides facing the sun are brighter, and light shines green through the crests.
  color *= 0.9 + 1.5 * (dot(normal, sunDirection) - sunDirection.y);
  color += midColor * 0.55 * max(0.0, wave.z) * vec3(0.8, 1.1, 1.0);
  color += shallowColor * 0.7 * lightNet(p) * (1.0 - smoothstep(0.15, 1.5, depth)) * (1.0 - smoothstep(0.1, 0.35, pixel));

  // The mirrored sky: strong where the surface is seen at a low angle.
  vec3 mirrored = reflect(-view, normal);
  vec3 sky = mix(skyLow, skyHigh, smoothstep(0.0, 0.75, abs(mirrored.y)));
  float mirror = 0.05 + 0.95 * pow(1.0 - max(0.0, dot(normal, view)), 4.0);
  color = mix(color, sky, min(0.75, mirror));

  // The sun glitters where a wave has just the slope that throws it at the eye. From above no wave is that steep, so
  // the slope asked for is kept within reach and the sea sparkles from every side.
  vec3 halfway = normalize(view + sunDirection);
  vec2 wanted = -halfway.xz / halfway.y;
  wanted *= min(1.0, 0.36 / max(1e-3, length(wanted)));
  vec2 off = wave.xy - wanted;
  float glitter = exp(-dot(off, off) / 0.006) + 0.16 * exp(-dot(off, off) / 0.06);
  color += sunGlint * glitter * 0.75 * smoothstep(0.1, 1.2, depth);

  // Foam: white caps on the highest waves far out; breakers that roll in and fade; and the swash on the sand.
  float lace = noise(p * 3.1 + vec2(time * 0.25, 0.0)) * 0.6 + noise(p * 7.3 - time * 0.2) * 0.4;
  // Up close the foam breaks into bubbles.
  lace += (noise(p * 19.0 + time * 0.3) - 0.5) * 0.35 * (1.0 - smoothstep(0.02, 0.06, pixel));
  float caps = smoothstep(0.3, 0.5, wave.z + 0.35 * (lace - 0.5)) * smoothstep(3.0, 5.0, depth) * 0.4;
  float uneven = noise(p * 0.22) * 6.0 + noise(p * 0.8) * 0.8;
  float roll = fract(shore * 0.36 + time * 0.16 + uneven * 0.3);
  float breaker = smoothstep(0.0, 0.1, roll) * (1.0 - smoothstep(0.1, 0.5, roll));
  breaker *= (1.0 - smoothstep(2.0, 5.5, shore)) * smoothstep(0.3, 0.62, lace + 0.25 * breaker);
  float reach = 0.3 + 0.22 * sin(time * 0.9 + uneven * 2.0);
  float swash = 1.0 - smoothstep(reach * 0.6, reach, shore + 0.25 * (lace - 0.5));
  float foam = clamp(max(max(caps, breaker * 0.75), swash * 0.85), 0.0, 1.0);
  color = mix(color, foamColor * (0.7 + 0.5 * lace), foam);

  float alpha = mix(mix(0.42, 0.97, smoothstep(0.0, 2.4, depth)), 1.0, max(openSea, onMap ? 0.0 : 1.0));
  gl_FragColor = vec4(color, max(alpha, max(foam * 0.95, mirror)));
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;
