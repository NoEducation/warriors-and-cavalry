// Render-only. Damage is immediate, while the visible shot follows the archer's release and game clock.
import * as THREE from 'three';
import { ARROW_TIMING, arrowFlightTicks } from '../sim/arrow-timing';
import { isRanged } from '../sim/unit-kind';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { StrikeAim } from '../sim/unit-view';
import type { World } from '../sim/world';
import { arrowGeometry, arrowMaterial } from './arrow-shape';
import { bowPosition, strikeTarget } from './strike-position';
import type { WorldLayer } from './world-layer';

/** Flight shape in tiles. */
export const ARROW_CONFIG = Object.freeze({
  capacity: 128,
  hitHeight: 0.48,
  risePerTile: 0.14,
  minRise: 0.42,
  maxRise: 2.4,
});

interface Flight {
  readonly from: THREE.Vector3;
  readonly to: THREE.Vector3;
  readonly start: number;
  readonly duration: number;
  readonly rise: number;
}

export class ArrowFlights implements WorldLayer {
  /** Add this to the scene. The whole volley uses one draw call. */
  public readonly object = new THREE.Group();
  private readonly mesh = new THREE.InstancedMesh(arrowGeometry(), arrowMaterial(), ARROW_CONFIG.capacity);
  private readonly trail = new THREE.InstancedBufferAttribute(new Float32Array(ARROW_CONFIG.capacity), 1);
  private readonly seen = new WeakSet<StrikeAim>();
  private readonly flights: Flight[] = [];
  private readonly at = new THREE.Vector3();
  private readonly tangent = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly origin = new THREE.Vector3();

  /** Creates the empty arrow mesh, for the arrows over ground `sight` sees. */
  public constructor(private readonly sight: Sight = ALL_SEEN) {
    this.mesh.name = 'arrows';
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.geometry.setAttribute('trailLength', this.trail.setUsage(THREE.DynamicDrawUsage));
    this.object.add(this.mesh);
  }

  /** Arrows in the air right now, excluding archers still drawing. */
  public get inFlight(): number {
    return this.mesh.count;
  }

  /** Record each strike once, even if the victim has already disappeared. Draw only the airborne shots. */
  public update(world: World, tickFraction: number): void {
    const now = world.tickCount + tickFraction;
    const c = ARROW_CONFIG;
    for (const unit of world.units()) {
      const aim = unit.lastStrikeAim;
      if (!isRanged(unit.kind) || unit.lastStrikeWithKnife || !aim || this.seen.has(aim)) continue;
      this.seen.add(aim);
      const start = unit.lastStrikeTick + ARROW_TIMING.releaseTicks;
      const duration = arrowFlightTicks(aim);
      if (now >= start + duration) continue;
      const to = strikeTarget(world, aim, new THREE.Vector3());
      to.y += c.hitHeight;
      const from = bowPosition(world, aim, unit.id, to);
      const distance = Math.hypot(to.x - from.x, to.z - from.z);
      const rise = THREE.MathUtils.clamp(distance * c.risePerTile, c.minRise, c.maxRise);
      this.flights.push({ from, to, start, duration, rise });
    }

    let kept = 0;
    let count = 0;
    for (const flight of this.flights) {
      const t = (now - flight.start) / flight.duration;
      if (t >= 1) continue;
      this.flights[kept++] = flight;
      if (t < 0 || count >= c.capacity) continue;
      const place = this.place(flight, t);
      if (!this.sight.sees(this.at.x, this.at.z)) continue;
      this.mesh.setMatrixAt(count, place);
      // The wake starts at the bowstring and can only extend over ground already covered.
      this.trail.setX(count++, 0.1 + this.at.distanceTo(flight.from));
    }
    this.flights.length = kept;
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    if (count > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.trail.needsUpdate = true;
    }
  }

  /** Frees the mesh, geometry and material. Call once. */
  public dispose(): void {
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.count = this.flights.length = 0;
    this.object.clear();
  }

  /** Position on a parabola and point local +z along its instantaneous direction of travel. */
  private place({ from, to, rise }: Flight, t: number): THREE.Matrix4 {
    this.at.lerpVectors(from, to, t);
    this.at.y += 4 * rise * t * (1 - t);
    this.tangent.subVectors(to, from);
    this.tangent.y += 4 * rise * (1 - 2 * t);
    return this.matrix.lookAt(this.tangent, this.origin, this.up).setPosition(this.at);
  }
}
