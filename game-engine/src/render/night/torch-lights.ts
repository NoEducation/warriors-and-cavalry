// The light of every burning torch, drawn into a texture the size of the picture: light on what is seen (rgb) and the
// glow of the air (alpha). Each torch costs only the pixels it reaches, so a castle may have hundreds.
import * as THREE from 'three';
import { TORCH_LIGHT_FRAGMENT_SHADER, TORCH_LIGHT_VERTEX_SHADER } from './torch-light-shader';

/** Frozen; tune by editing the source. */
export const TORCH_LIGHT_CONFIG = Object.freeze({
  /** What the light adds to the moonlight, as shares of full daylight. */
  color: Object.freeze([1.35, 0.72, 0.34] as const),
  /** Room for this many torches at first; it doubles when they need more. */
  capacity: 128,
});

export class TorchLights {
  /** The light of the last `render`, for the pass that puts the picture together. */
  public readonly target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    magFilter: THREE.NearestFilter,
    minFilter: THREE.NearestFilter,
    depthBuffer: false,
  });
  private readonly scene = new THREE.Scene();
  private readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private capacity: number = TORCH_LIGHT_CONFIG.capacity;
  private places!: THREE.InstancedBufferAttribute;
  private powers!: THREE.InstancedBufferAttribute;
  private count = 0;
  private dark = false;

  /** No torch burns at first. */
  public constructor() {
    this.material = new THREE.ShaderMaterial({
      vertexShader: TORCH_LIGHT_VERTEX_SHADER,
      fragmentShader: TORCH_LIGHT_FRAGMENT_SHADER,
      // The far side of the ball, so it still covers its pixels with the camera inside it.
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      uniforms: {
        sceneDepth: { value: null },
        pixels: { value: new THREE.Vector2(1, 1) },
        toWorld: { value: new THREE.Matrix4() },
        eye: { value: new THREE.Vector3() },
        lightColor: { value: new THREE.Vector3(...TORCH_LIGHT_CONFIG.color) },
      },
    });
    this.mesh = new THREE.Mesh(this.createGeometry(), this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  /** How many torches burn. */
  public get burning(): number {
    return this.count;
  }

  /** Puts all torches out. Call before adding those of a new frame. */
  public clear(): void {
    this.count = 0;
  }

  /** Adds a flame at (x, y, z) whose light reaches `reach` tiles, at `power` (1: full). Call after `clear`, every frame. */
  public add(x: number, y: number, z: number, reach: number, power: number): void {
    if (this.count === this.capacity) this.grow();
    this.places.setXYZW(this.count, x, y, z, reach);
    this.powers.setX(this.count, power);
    this.count++;
  }

  /** Draws the light on what `camera` sees, given the picture's `depth` and size. Leaves `webgl` drawing into `target`. */
  public render(webgl: THREE.WebGLRenderer, camera: THREE.Camera, depth: THREE.Texture | null, size: THREE.Vector2): void {
    if (this.count === 0 && this.dark) return;
    this.dark = this.count === 0;
    this.target.setSize(size.x, size.y);
    this.places.needsUpdate = true;
    this.powers.needsUpdate = true;
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    const { sceneDepth, pixels, toWorld, eye } = this.material.uniforms;
    sceneDepth.value = depth;
    pixels.value.copy(size);
    toWorld.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    eye.value.setFromMatrixPosition(camera.matrixWorld);
    webgl.setRenderTarget(this.target);
    webgl.setClearColor(0x000000, 0);
    webgl.clear();
    webgl.render(this.scene, camera);
  }

  /** Frees the texture, the balls and the shader. Call once. */
  public dispose(): void {
    this.target.dispose();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }

  private createGeometry(): THREE.InstancedBufferGeometry {
    const ball = new THREE.IcosahedronGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', ball.getAttribute('position'));
    this.places = new THREE.InstancedBufferAttribute(new Float32Array(this.capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.powers = new THREE.InstancedBufferAttribute(new Float32Array(this.capacity), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('torch', this.places);
    geometry.setAttribute('power', this.powers);
    return geometry;
  }

  private grow(): void {
    const { places, powers } = this;
    this.capacity *= 2;
    this.mesh.geometry.dispose();
    this.mesh.geometry = this.createGeometry();
    this.places.array.set(places.array);
    this.powers.array.set(powers.array);
  }
}
