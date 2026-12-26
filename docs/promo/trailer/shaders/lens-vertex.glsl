// Every pass of the film's lens: one quad over the whole picture.
varying vec2 uv0;

void main() {
  uv0 = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
