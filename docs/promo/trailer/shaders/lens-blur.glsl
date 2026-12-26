// Blurs what is brighter than `cut` along the step `d`: the glow round bright things.
uniform sampler2D m;
uniform vec2 d;
uniform float cut;
varying vec2 uv0;

void main() {
  vec3 c = vec3(0.);
  float w = 0.;
  for (int i = -12; i <= 12; i++) {
    float g = exp(-float(i*i) / 60.);
    vec3 s = texture2D(m, uv0 + d * float(i)).rgb;
    c += g * max(s - cut, 0.);
    w += g;
  }
  gl_FragColor = vec4(c / w, 1.);
}
