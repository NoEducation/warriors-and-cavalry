// The sea: passes the world position and the sea-texture coordinate to the fragment shader. Used by WaterLayer.

uniform vec2 mapSize;
#include "./varyings.glsl"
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
