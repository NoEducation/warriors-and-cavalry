// The sunset sky: a ball round the camera, always behind everything else. Used by Look.
varying vec3 d;

void main() {
  d = position;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position.z = gl_Position.w * 0.99999;
}
