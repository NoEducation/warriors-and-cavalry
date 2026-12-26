// Mountain mist: turns each instance's quad to face the camera, sized by its radius, and passes on the distance to the
// camera. Used by MountainMist.

attribute vec4 bank; // xyz: centre, w: radius
attribute float phase;
#include "./varyings.glsl"
#include <fog_pars_vertex>

void main() {
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  // Flattened banks: wider than tall, so they lie along the slopes like clouds caught on the peaks.
  vec3 world = bank.xyz + bank.w * (right * position.x + up * position.y * 0.55);
  vUv = position.xy;
  vWorldXz = world.xz;
  vPhase = phase;
  vCameraDistance = distance(cameraPosition, bank.xyz);
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  // Depth of the bank's near side: the slope it hangs on does not cut its flat quad off along a hard line.
  vec4 nearSide = projectionMatrix * vec4(mvPosition.xy, min(mvPosition.z + bank.w, -1.0), 1.0);
  gl_Position.z = nearSide.z / nearSide.w * gl_Position.w;
  #include <fog_vertex>
}
