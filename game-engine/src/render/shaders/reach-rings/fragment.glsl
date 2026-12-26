// The reach bands: one colour at the opacity of the vertices. Used by ReachRings.

uniform vec3 color;
varying float vAlpha;

void main() {
  gl_FragColor = vec4(color, vAlpha);
}
