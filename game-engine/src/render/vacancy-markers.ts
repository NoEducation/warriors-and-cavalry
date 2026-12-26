// A floating "!" over every production building that has no worker: amber while it waits for a free peasant (the
// housing limit is reached), red while no peasant can reach it or it
// waits after its worker was killed.
import * as THREE from 'three';
import { OBJECT_KINDS } from '../sim/object-kind';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { World } from '../sim/world';
import { floorHeight } from './floor-height';
import type { WorldLayer } from './world-layer';

/** Marker sizes (tiles), motion and colours (sRGB); frozen, tune by editing the source. */
export const VACANCY_MARKER_CONFIG = Object.freeze({
  capacity: 256,
  /** Height of the marker's foot above the floor, per footprint tile (above the health bar). */
  heightPerTile: 1.1,
  /** Up-and-down bob: amplitude in tiles and period in ticks. */
  bob: 0.08,
  bobTicks: 20,
  barWidth: 0.22,
  barHeight: 0.6,
  gap: 0.12,
  noWorker: 0xf2b233,
  blocked: 0xe0402f,
});

export class VacancyMarkers implements WorldLayer {
  /** Add this to the scene; one instanced mesh named `vacancy-marker` (each marker is two instances: bar and dot). */
  public readonly object = new THREE.Group();
  private readonly geometry = new THREE.BoxGeometry(1, 1, 1);
  private readonly material = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private readonly mesh: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  private count = 0;

  /** Creates the empty marker mesh, for the buildings `sight` sees. */
  public constructor(private readonly sight: Sight = ALL_SEEN) {
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, VACANCY_MARKER_CONFIG.capacity * 2);
    this.mesh.name = 'vacancy-marker';
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, this.color.set(0xffffff));
    this.object.add(this.mesh);
  }

  /** The number of buildings marked now. */
  public get markedCount(): number {
    return this.count / 2;
  }

  /** Marks every production building of `world` without a worker. Call once per frame. */
  public update(world: World, tickFraction: number): void {
    const c = VACANCY_MARKER_CONFIG;
    this.count = 0;
    const phase = ((world.tickCount + tickFraction) / c.bobTicks) * Math.PI * 2;
    for (const object of world.objects()) {
      const status = world.productionState(object.id)?.status;
      if (status !== 'noWorker' && status !== 'workerCannotReach' && status !== 'workplaceDangerous') continue;
      if (!this.sight.seesObject(object)) continue;
      if (this.count >= c.capacity * 2) break;
      const { width, height } = OBJECT_KINDS[object.kind];
      const x = object.tx + width / 2;
      const z = object.ty + height / 2;
      const bob = Math.sin(phase + object.id) * c.bob;
      const foot = floorHeight(world.map, object.kind, object.tx, object.ty) + c.heightPerTile * Math.max(width, height) + bob;
      this.color.set(status === 'noWorker' ? c.noWorker : c.blocked);
      this.add(x, foot + c.barWidth + c.gap + c.barHeight / 2, z, c.barWidth, c.barHeight);
      this.add(x, foot + c.barWidth / 2, z, c.barWidth, c.barWidth);
    }
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /** Frees the geometry and material. Call once. */
  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.dispose();
    this.object.clear();
  }

  /** One box of the current colour centred on (x, y, z), `w` wide and deep and `h` tall. */
  private add(x: number, y: number, z: number, w: number, h: number): void {
    this.mesh.setMatrixAt(this.count, this.matrix.makeScale(w, h, w).setPosition(x, y, z));
    this.mesh.setColorAt(this.count, this.color);
    this.count++;
  }
}
