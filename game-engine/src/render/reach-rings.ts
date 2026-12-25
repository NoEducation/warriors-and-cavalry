// A faint, feathered band on the ground around each selected shooter, about where its shots stop: shaped by the
// reach its height above the ground around it gives it, wider on a wall or tower, longer down a slope. It has no
// hard edge: the band fades in from inside and out past the reach, a hint of the distance rather than a line.
import * as THREE from 'three';
import type { GameMap } from '../sim/game-map';
import { RAIDERS } from '../sim/owner';
import { isRanged } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import { MountainRelief } from './mountain-relief';
import { reachOutline } from './reach-outline';
import type { UnitLayer } from './unit-layer';

/** Band look; frozen, tune by editing the source. */
export const REACH_RING_CONFIG = Object.freeze({
  /** Most bands drawn at once. */
  capacity: 32,
  /** Directions round one band. */
  segments: 72,
  /** Rows across the band: their offset from the reach in tiles (inside negative) and their share of `opacity`. */
  rows: Object.freeze([
    Object.freeze({ offset: -1.8, alpha: 0 }),
    Object.freeze({ offset: -0.9, alpha: 0.45 }),
    Object.freeze({ offset: 0, alpha: 1 }),
    Object.freeze({ offset: 0.6, alpha: 0.35 }),
    Object.freeze({ offset: 1.2, alpha: 0 }),
  ]),
  /** Opacity at the reach itself. */
  opacity: 0.17,
  /** Height above the ground, so the band does not sink into slopes. */
  lift: 0.12,
  color: 0xf4e9c0,
  /** Ticks an outline is kept before it is worked out again (buildings and walls change what an archer reaches). */
  refreshTicks: 10,
});

/** One selected archer's outline, worked out where it stood. */
interface Outline {
  tx: number;
  ty: number;
  tick: number;
  readonly radii: Float32Array;
}

const ROWS = REACH_RING_CONFIG.rows.length;

export class ReachRings {
  /** Add this to the scene once; it stays across maps. */
  public readonly object: THREE.Mesh;
  private readonly geometry = new THREE.BufferGeometry();
  private readonly positions: THREE.BufferAttribute;
  private readonly feet = new THREE.Vector3();
  private readonly outlines = new Map<number, Outline>();
  private relief: MountainRelief | null = null;

  /** Creates the empty band mesh, every band's points and faces laid out once. */
  public constructor() {
    const { capacity, segments, opacity, color, rows } = REACH_RING_CONFIG;
    const perRing = segments * ROWS;
    this.positions = new THREE.BufferAttribute(new Float32Array(capacity * perRing * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const alpha = new Float32Array(capacity * perRing);
    const index: number[] = [];
    for (let r = 0; r < capacity; r++) {
      const base = r * perRing;
      for (let s = 0; s < segments; s++) {
        for (let row = 0; row < ROWS; row++) alpha[base + s * ROWS + row] = rows[row].alpha * opacity;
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
   * Bands the player's shooters among the units `ids` of `world`, centred where `units` draws them this frame and
   * shaped by how far they reach from the tile they stand on. Call once per frame, after the world view update.
   */
  public update(world: World, ids: readonly number[], units: UnitLayer | null, tickFraction: number): void {
    let count = 0;
    for (const id of ids) {
      const unit = world.unitById(id);
      if (!unit || !units || !isRanged(unit.kind) || unit.owner === RAIDERS) continue;
      if (count >= REACH_RING_CONFIG.capacity) break;
      units.placeOf(world, unit, tickFraction, this.feet);
      this.fill(this.reliefOf(world.map), count++, this.feet.x, this.feet.z, this.outlineOf(world, unit).radii);
    }
    for (const id of this.outlines.keys()) if (!ids.includes(id)) this.outlines.delete(id);
    this.geometry.setDrawRange(0, count * REACH_RING_CONFIG.segments * (ROWS - 1) * 6);
    this.object.visible = count > 0;
    this.positions.needsUpdate = true;
  }

  /** The drawn ground of `map`, made again when the map changes. */
  private reliefOf(map: GameMap): MountainRelief {
    if (this.relief?.map !== map) this.relief = new MountainRelief(map);
    return this.relief;
  }

  /** Frees the geometry and material. Call once. */
  public dispose(): void {
    this.geometry.dispose();
    (this.object.material as THREE.Material).dispose();
  }

  /** The shooter `unit`'s outline from its tile, worked out again when it moved or the last one is old. */
  private outlineOf(world: World, unit: UnitView): Outline {
    const { id, tx, ty } = unit;
    let outline = this.outlines.get(id);
    if (!outline) {
      outline = { tx: -1, ty: -1, tick: 0, radii: new Float32Array(REACH_RING_CONFIG.segments) };
      this.outlines.set(id, outline);
    }
    const stale = world.tickCount - outline.tick >= REACH_RING_CONFIG.refreshTicks || world.tickCount < outline.tick;
    if (outline.tx !== tx || outline.ty !== ty || stale) {
      reachOutline(world, tx, ty, outline.radii, unit.kind, unit.level);
      [outline.tx, outline.ty, outline.tick] = [tx, ty, world.tickCount];
    }
    return outline;
  }

  /** Lays band `ring` around (x, z), `radii` tiles out in each direction, on the drawn ground. */
  private fill(relief: MountainRelief, ring: number, x: number, z: number, radii: Float32Array): void {
    const { segments, rows, lift } = REACH_RING_CONFIG;
    const array = this.positions.array as Float32Array;
    for (let s = 0; s < segments; s++) {
      const angle = (s / segments) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      for (let row = 0; row < ROWS; row++) {
        const r = Math.max(0.3, radii[s] + rows[row].offset);
        const [px, pz] = [x + cos * r, z + sin * r];
        const i = ((ring * segments + s) * ROWS + row) * 3;
        array[i] = px;
        array[i + 1] = relief.heightAt(px, pz) + lift;
        array[i + 2] = pz;
      }
    }
  }
}
