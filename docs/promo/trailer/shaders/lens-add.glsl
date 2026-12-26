// Adds one moment of a frame to the sum, at its share `k`.
uniform sampler2D m;
uniform float k;
varying vec2 uv0;

void main() {
  gl_FragColor = vec4(min(texture2D(m, uv0).rgb, vec3(6.0)) * k, 1.0);
}
