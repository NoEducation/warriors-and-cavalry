// One torch's light: adds, for each pixel the ball covers, the light falling on the spot behind that pixel (rgb) and the glow
// of the air round the flame in front of it (alpha). Used by TorchLights.

uniform highp sampler2D sceneDepth;
uniform vec2 pixels;
uniform mat4 toWorld;
uniform vec3 eye;
uniform vec3 lightColor;
#include "./varyings.glsl"

void main() {
  vec2 uv = gl_FragCoord.xy / pixels;
  float depth = texture2D(sceneDepth, uv).r;
  vec4 world = toWorld * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
  vec3 spot = world.xyz / world.w;
  vec3 dir = normalize(spot - eye);
  // The sea leaves no depth: light its surface, not the seabed.
  if (spot.y < 0.0 && dir.y < -1e-4) spot = eye - dir * (eye.y / dir.y);

  vec3 normal = cross(dFdx(spot), dFdy(spot));
  normal = length(normal) > 1e-9 ? normalize(normal) : vec3(0.0, 1.0, 0.0);
  if (dot(normal, dir) > 0.0) normal = -normal;
  vec3 way = vFlame - spot;
  float away = length(way);
  float edge = clamp(1.0 - pow(away / vReach, 2.0), 0.0, 1.0);
  float facing = 0.4 + 0.6 * max(dot(normal, way / max(away, 1e-3)), 0.0);
  float light = edge * edge * facing * 1.6 / (1.0 + 0.24 * away * away);

  // Where the line of sight passes closest to the flame, unless something stands before it.
  float along = clamp(dot(vFlame - eye, dir), 0.0, distance(spot, eye) + 0.25);
  float past = distance(eye + dir * along, vFlame);
  float glow = 0.3 * exp(-past * past * 9.0) + 0.05 * exp(-past * past * 0.9);

  gl_FragColor = vec4(lightColor * light, glow) * vPower;
}
