// Grades the finished picture: glow, tone curve, saturation, split toning, vignette, flash and film grain.
uniform sampler2D m;
uniform sampler2D b;
uniform float gain;
uniform float seed;
uniform float sat;
uniform float flash;
varying vec2 uv0;

float h(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453);
}

void main() {
  vec3 c = texture2D(m, uv0).rgb * gain * 1.55 + texture2D(b, uv0).rgb * .55;
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  float l = dot(c, vec3(.299, .587, .114));
  c = mix(vec3(l), c, sat);
  c += (1. - l) * (1. - l) * vec3(-.012, -.004, .022) + l * l * vec3(.03, .008, -.03);
  vec2 q = uv0 - .5;
  c *= 1. - .85 * pow(dot(q, q) * 1.6, 1.6);
  c = mix(c, vec3(1., .86, .62), flash);
  c += (h(gl_FragCoord.xy) - .5) * .008;
  gl_FragColor = vec4(c, 1.);
}
