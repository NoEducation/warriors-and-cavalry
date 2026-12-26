// The fog-of-war pass: one quad over the whole picture. Used by FogOfWarPass.

varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
