// The sunset sky: glow round the sun, haze along the horizon and drifting clouds lit from below. Used by Look.
varying vec3 d;
uniform vec3 sun;
uniform vec3 haze;
uniform float t;

float h(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float n(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);
}

float fbm(vec2 p) {
  float a=.5, s=0.;
  for (int i=0;i<5;i++) {
    s+=a*n(p);
    p=p*2.03+7.1;
    a*=.5;
  }
  return s;
}

void main() {
  vec3 v = normalize(d);
  float y = max(v.y, 0.0);
  float s = max(dot(v, sun), 0.0);
  vec3 low = mix(vec3(.150,.052,.040), vec3(.62,.20,.055), pow(s, 6.0));
  vec3 high = mix(vec3(.018,.012,.028), vec3(.085,.022,.028), pow(s, 2.0));
  vec3 c = mix(low, high, smoothstep(0.0, 0.42, y));
  vec2 q = v.xz / (y + 0.14);
  float cl = smoothstep(.46, .78, fbm(q * vec2(.9, 1.5) + t * .02)) * smoothstep(0.0, .10, y);
  vec3 lit = mix(vec3(.040,.016,.024), vec3(.75,.23,.07), pow(s, 3.0) * .85 + .05);
  c = mix(c, lit, cl * .75);
  c += vec3(1.0,.62,.25) * (pow(s, 90.0) * .5 + pow(s, 1400.0) * 3.0);
  c = mix(haze, c, smoothstep(-0.02, 0.055, v.y));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}
