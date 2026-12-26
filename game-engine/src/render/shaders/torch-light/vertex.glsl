// One torch's light: a ball drawn round the torch, as far as its light reaches. Used by TorchLights.

attribute vec4 torch; // the flame's place, and how far its light reaches
attribute float power;
#include "./varyings.glsl"
void main() {
  vFlame = torch.xyz;
  vReach = torch.w;
  vPower = power;
  // A little larger than the reach, because the ball has flat faces.
  gl_Position = projectionMatrix * viewMatrix * vec4(torch.xyz + position * torch.w * 1.26, 1.0);
}
