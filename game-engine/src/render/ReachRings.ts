// A faint, soft-edged circle on the ground around each selected Archer, at the edge of how far it shoots from where
// it stands: wider on a wall, wider still on a tower or the keep roof.
import * as THREE from 'three';
import { reachOn } from '../sim/Battlefield';
import type { GameMap } from '../sim/GameMap';
import { Side, UnitKind } from '../sim/UnitKind';
import type { World } from '../sim/World';
import type { UnitLayer } from './UnitLayer';

/** Ring look; frozen, tune by editing the source. */
export const REACH_RING_CONFIG = Object.freeze({
  /** Most rings drawn at once. */
  capacity: 32,
  /** Points around one ring. */
  segments: 72,
  /** Half the width of the soft band, in tiles; it fades to nothing at both sides. */
  halfWidth: 0.45,
  /** Opacity at the middle of the band. */
  opacity: 0.28,
  /** Height above the ground, so the ring does not sink into slopes. */
  lift: 0.12,
  color: 0xf4e9c0,
});

/** Rows of points across the band: inner edge, middle, outer edge. */
const ROWS = 3;

export class ReachRings {
  /** Add this to the scene once; it stays across maps. */
  public readonly object: THREE.Mesh;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly positions: THREE.BufferAttribute;
  private readonly feet = new THREE.Vector3();

  /** Creates the empty ring mesh, every ring's points and faces laid out once. */
  public constructor() {
    const { capacity, segments, opacity, color } = REACH_RING_CONFIG;
    const perRing = segments * ROWS;
    this.positions = new THREE.BufferAttribute(new Float32Array(capacity * perRing * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const alpha = new Float32Array(capacity * perRing);
    const index: number[] = [];
    for (let r = 0; r < capacity; r++) {
      const base = r * perRing;
      for (let s = 0; s < segments; s++) {
        alpha[base + s * ROWS + 1] = opacity; // only the middle row shows; the edges fade to it
        const next = (s + 1) % segments;
        for (let row = 0; row < ROWS - 1; row++) {
          const a = base + s * ROWS + row;
          const b = base + next * ROWS + row;
          index.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    this.geometry.setAttribute('position', this.positions);
    this.geometry.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
    this.geometry.setIndex(index);
    this.geometry.setDrawRange(0, 0);
    const material = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(color) } },
      vertexShader: 'attribute float alpha; varying float vAlpha; void main() { vAlpha = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 color; varying float vAlpha; void main() { gl_FragColor = vec4(color, vAlpha); }',
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.object = new THREE.Mesh(this.geometry, material);
    this.object.name = 'reach-rings';
    this.object.frustumCulled = false;
    this.object.renderOrder = 2;
  }

  /**
   * Rings the player's Archers among the units `ids` of `world`, centred where `units` draws them this frame, at
   * their reach from the tile they stand on, following the ground. Call once per frame, after the world view update.
   */
  public update(world: World, ids: readonly number[], units: UnitLayer | null, tickFraction: number): void {
    let count = 0;
    for (const id of ids) {
      const unit = world.unitById(id);
      if (!unit || !units || unit.kind !== UnitKind.Archer || unit.side !== Side.Player) continue;
      if (count >= REACH_RING_CONFIG.capacity) break;
      units.placeOf(world, unit, tickFraction, this.feet);
      this.fill(world.map, count++, this.feet.x, this.feet.z, reachOn(unit.kind, world.walkClass(unit.tx, unit.ty)) + 0.5);
    }
    const perRing = REACH_RING_CONFIG.segments * (ROWS - 1) * 6;
    this.geometry.setDrawRange(0, count * perRing);
    this.object.visible = count > 0;
    this.positions.needsUpdate = true;
  }

  /** Frees the geometry and material. Call once. */
  public dispose(): void {
    this.geometry.dispose();
    (this.object.material as THREE.Material).dispose();
  }

  /** Lays ring `ring` around (x, z) at `radius` tiles on the ground of `map`. */
  private fill(map: GameMap, ring: number, x: number, z: number, radius: number): void {
    const { segments, halfWidth, lift } = REACH_RING_CONFIG;
    const array = this.positions.array as Float32Array;
    for (let s = 0; s < segments; s++) {
      const angle = (s / segments) * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      for (let row = 0; row < ROWS; row++) {
        const r = radius + (row - 1) * halfWidth;
        const px = x + cos * r;
        const pz = z + sin * r;
        const i = ((ring * segments + s) * ROWS + row) * 3;
        array[i] = px;
        array[i + 1] = groundAt(map, px, pz) + lift;
        array[i + 2] = pz;
      }
    }
  }
}

/** The ground height at world (x, z), blended from the corner heights of the tile under it; clamped to the map. */
export function groundAt(map: GameMap, x: number, z: number): number {
  const cx = Math.min(Math.max(x, 0), map.width - 1e-4);
  const cz = Math.min(Math.max(z, 0), map.height - 1e-4);
  const tx = Math.floor(cx);
  const ty = Math.floor(cz);
  const fx = cx - tx;
  const fz = cz - ty;
  const top = map.heightAt(tx, ty) * (1 - fx) + map.heightAt(tx + 1, ty) * fx;
  const bottom = map.heightAt(tx, ty + 1) * (1 - fx) + map.heightAt(tx + 1, ty + 1) * fx;
  return top * (1 - fz) + bottom * fz;
}
