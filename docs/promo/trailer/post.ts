// The film's lens: averages several moments of each frame (a real shutter, and smooth edges), then grades the picture.
import * as THREE from 'three';
import { gl, H, W } from './stage';

const target = (w: number, h: number, samples = 0): THREE.WebGLRenderTarget =>
  new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthBuffer: samples > 0 });
const VERT = 'varying vec2 uv0; void main(){ uv0 = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false;
const flat = new THREE.Scene(); flat.add(quad);
const eye = new THREE.Camera();

function pass(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, blending, depthTest: false, depthWrite: false, transparent: blending !== THREE.NoBlending });
}

const one = target(W, H, 4);
const sum = target(W, H);
const small = [target(W / 4, H / 4), target(W / 4, H / 4)];
const add = pass('uniform sampler2D m; uniform float k; varying vec2 uv0; void main(){ gl_FragColor = vec4(min(texture2D(m, uv0).rgb, vec3(6.0)) * k, 1.0); }', { m: { value: one.texture }, k: { value: 1 } }, THREE.CustomBlending);
add.blendSrc = THREE.OneFactor; add.blendDst = THREE.OneFactor; add.blendEquation = THREE.AddEquation;
const blur = pass(`uniform sampler2D m; uniform vec2 d; uniform float cut; varying vec2 uv0;
  void main(){ vec3 c = vec3(0.); float w = 0.; for (int i = -12; i <= 12; i++) { float g = exp(-float(i*i) / 60.); vec3 s = texture2D(m, uv0 + d * float(i)).rgb; c += g * max(s - cut, 0.); w += g; } gl_FragColor = vec4(c / w, 1.); }`,
  { m: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } });
const grade = pass(`uniform sampler2D m; uniform sampler2D b; uniform float gain; uniform float seed; uniform float sat; uniform float flash; varying vec2 uv0;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
  void main(){
    vec3 c = texture2D(m, uv0).rgb * gain * 1.55 + texture2D(b, uv0).rgb * .55;
    c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);
    c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
    float l = dot(c, vec3(.299, .587, .114));
    c = mix(vec3(l), c, sat);
    c += (1. - l) * (1. - l) * vec3(-.012, -.004, .022) + l * l * vec3(.03, .008, -.03);
    vec2 q = uv0 - .5; c *= 1. - .85 * pow(dot(q, q) * 1.6, 1.6);
    c = mix(c, vec3(1., .86, .62), flash);
    c += (h(gl_FragCoord.xy) - .5) * .008;
    gl_FragColor = vec4(c, 1.);
  }`, { m: { value: sum.texture }, b: { value: small[0]!.texture }, gain: { value: 1 }, seed: { value: 0 }, sat: { value: 1.18 }, flash: { value: 0 } });

function run(material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
  quad.material = material as never; gl.setRenderTarget(to); gl.render(flat, eye);
}

/** Draws one film frame: `moment(i)` moves the scene to the i-th of `n` moments and gives its scene and camera. */
export function expose(n: number, moment: (i: number) => { scene: THREE.Scene; camera: THREE.PerspectiveCamera }, look: { gain?: number; flash?: number; seed?: number; sat?: number }): void {
  gl.autoClear = true;
  gl.setRenderTarget(sum); gl.setClearColor(0, 1); gl.clear();
  add.uniforms.k!.value = 1 / n;
  for (let i = 0; i < n; i++) {
    const { scene, camera } = moment(i);
    camera.setViewOffset(W, H, ((i * 0.618) % 1) - 0.5, ((i * 0.382 + 0.25) % 1) - 0.5, W, H);
    gl.setRenderTarget(one); gl.render(scene, camera);
    gl.autoClear = false; run(add, sum); gl.autoClear = true;
  }
  blur.uniforms.cut!.value = 0.85; blur.uniforms.m!.value = sum.texture; blur.uniforms.d!.value.set(3 / W, 0); run(blur, small[1]!);
  blur.uniforms.cut!.value = 0; blur.uniforms.m!.value = small[1]!.texture; blur.uniforms.d!.value.set(0, 3 / H); run(blur, small[0]!);
  grade.uniforms.gain!.value = look.gain ?? 1; grade.uniforms.flash!.value = look.flash ?? 0;
  grade.uniforms.seed!.value = look.seed ?? 0; grade.uniforms.sat!.value = look.sat ?? 1.18;
  run(grade, null);
}
