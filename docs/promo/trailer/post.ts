// The film's lens: averages several moments of each frame (a real shutter, and smooth edges), then grades the picture.
import * as THREE from 'three';
import addShader from './shaders/lens-add.glsl';
import blurShader from './shaders/lens-blur.glsl';
import gradeShader from './shaders/lens-grade.glsl';
import vertexShader from './shaders/lens-vertex.glsl';
import { gl, H, W } from './stage';

const target = (w: number, h: number, samples = 0): THREE.WebGLRenderTarget =>
  new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples, depthBuffer: samples > 0 });
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false;
const flat = new THREE.Scene(); flat.add(quad);
const eye = new THREE.Camera();

function pass(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, blending, depthTest: false, depthWrite: false, transparent: blending !== THREE.NoBlending });
}

const one = target(W, H, 4);
const sum = target(W, H);
const small = [target(W / 4, H / 4), target(W / 4, H / 4)];
const add = pass(addShader, { m: { value: one.texture }, k: { value: 1 } }, THREE.CustomBlending);
add.blendSrc = THREE.OneFactor; add.blendDst = THREE.OneFactor; add.blendEquation = THREE.AddEquation;
const blur = pass(blurShader, { m: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } });
const grade = pass(gradeShader, { m: { value: sum.texture }, b: { value: small[0]!.texture }, gain: { value: 1 }, seed: { value: 0 }, sat: { value: 1.18 }, flash: { value: 0 } });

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
