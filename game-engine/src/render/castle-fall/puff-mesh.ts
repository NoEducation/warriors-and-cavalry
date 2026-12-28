// Draws the puffs of the castle fires in one call: each is a small ball (a cloud a rounder one) that the shader moves, shapes and
// colours from the time alone, so a burning castle costs the processor nothing between changes.
import * as THREE from 'three';
import fragmentShader from '../shaders/castle-fire/fragment.glsl';
import vertexShader from '../shaders/castle-fire/vertex.glsl';
import { FALL_CONFIG } from './fall-timeline';
import type { Puff } from './fire-puffs';

/** A puff and the height of the floor it burns on. */
export interface PlacedPuff extends Puff {
  readonly floor: number;
}

export class PuffMesh {
  /** Add this to the scene. */
  public readonly object: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  /** No puffs at first. `veil` puffs (smoke, dust) are see-through; the others (flames, sparks) are solid. */
  public constructor(name: string, veil: boolean) {
    const c = FALL_CONFIG;
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: veil,
      depthWrite: !veil,
      fog: true,
      defines: { GROWTH: c.growth.toFixed(3), FADE: (c.flamesOut - c.flamesFade).toFixed(3), COLLAPSE: c.collapse.toFixed(3) },
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time: { value: 0 } },
    });
    this.object = new THREE.Mesh(shape([], veil), material);
    this.object.name = name;
    this.object.frustumCulled = false; // the shader places the puffs
    this.object.visible = false;
    if (veil) this.object.renderOrder = 2; // over the water and the mist
  }

  /** How many puffs there are. */
  public get count(): number {
    return this.object.geometry.instanceCount;
  }

  /** Shows `puffs` instead of the old ones. Call when they change, not every frame. */
  public show(puffs: readonly PlacedPuff[]): void {
    this.object.geometry.dispose();
    this.object.geometry = shape(puffs, this.object.material.transparent);
    this.object.visible = puffs.length > 0;
  }

  /** Moves the puffs to where they are at `seconds`. Call once per frame. */
  public update(seconds: number): void {
    this.object.material.uniforms.time.value = seconds;
  }

  /** Frees the geometry and the shader. Call once. */
  public dispose(): void {
    this.object.geometry.dispose();
    this.object.material.dispose();
  }
}

function shape(puffs: readonly PlacedPuff[], veil: boolean): THREE.InstancedBufferGeometry {
  const ball = new THREE.IcosahedronGeometry(1, veil ? 2 : 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', ball.getAttribute('position'));
  const attribute = (size: number, of: (puff: PlacedPuff) => readonly number[]): THREE.InstancedBufferAttribute =>
    new THREE.InstancedBufferAttribute(new Float32Array(puffs.flatMap(of)), size);
  geometry.setAttribute('place', attribute(4, (p) => [p.x, p.floor, p.z, p.lift]));
  geometry.setAttribute('span', attribute(4, (p) => [p.from, p.until, p.falls, p.kind]));
  geometry.setAttribute('nature', attribute(2, (p) => [p.size, p.chance]));
  geometry.instanceCount = puffs.length;
  return geometry;
}
