// Marks over the enemies the player's soldiers attack: a red arrowhead that dips towards each target, and round the feet
// of the enemy under the cursor a broken ring that turns. Drawn over the finished picture, so night and walls hide none.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TICKS_PER_SECOND } from '../sim/game-time';
import type { MapObject } from '../sim/map-object';
import { OBJECT_KINDS } from '../sim/object-kind';
import { isMounted } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import { buildingBarHeight, HEALTH_BAR_CONFIG } from './health-bars';
import { floorHeight } from './floor-height';
import type { UnitLayer } from './unit-layer';

/** Look of the marks (tiles, seconds, sRGB); frozen, tune by editing the source. */
export const TARGET_MARK_CONFIG = Object.freeze({
  capacity: 128,
  /** The arrowhead's half width and height, and how far its tip is above the health bar. */
  width: 0.17,
  height: 0.34,
  gap: 0.14,
  /** How far it dips and how often. */
  dip: 0.1,
  dipsPerSecond: 1.2,
  /** The enemy under the cursor and buildings have a bigger one. */
  aimedScale: 1.35,
  buildingScale: 2,
  /** Marks keep their size on screen from this camera distance on, up to `maxGrowth` times. */
  fullSizeDistance: 22,
  maxGrowth: 3,
  color: 0xff3a24,
  aimedColor: 0xffb02e,
  edge: 0x2a0805,
  /** The ring under the cursor's enemy: four arcs, turning. */
  ringInner: 0.36,
  ringOuter: 0.47,
  arc: 1.15,
  turnsPerSecond: 0.2,
});

const UP = new THREE.Vector3(0, 1, 0);

/** An enemy to mark: a soldier or a building. */
export interface MarkedTarget {
  readonly unit?: UnitView;
  readonly building?: MapObject;
}

export class TargetMarks {
  /** Drawn on its own after the world (see `PixelRenderer.renderOver`). */
  public readonly scene = new THREE.Scene();
  private readonly edges: THREE.InstancedMesh;
  private readonly heads: THREE.InstancedMesh;
  private readonly ring: THREE.Mesh;
  private readonly at = new THREE.Vector3();
  private readonly eye = new THREE.Vector3();
  private readonly size = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  private aimed: MarkedTarget | null = null;
  private count = 0;

  /** Starts with no marks. Create once. */
  public constructor() {
    const c = TARGET_MARK_CONFIG;
    this.edges = this.createHeads('target-edges', c.width * 1.5, c.height * 1.42, c.edge, 1);
    this.heads = this.createHeads('target-heads', c.width, c.height, 0xffffff, 2);
    this.heads.setColorAt(0, this.color.set(c.color));
    const arcs = [0, 1, 2, 3].map((i) => new THREE.RingGeometry(c.ringInner, c.ringOuter, 8, 1, (i * Math.PI) / 2, c.arc));
    this.ring = new THREE.Mesh(mergeGeometries(arcs).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c.color, depthTest: false }));
    this.ring.name = 'target-ring';
    this.ring.visible = false;
    this.ring.renderOrder = 1;
    this.scene.add(this.ring);
  }

  /** Sets the enemy under the cursor that a right click would attack; null for none. */
  public aimAt(target: MarkedTarget | null): void {
    this.aimed = target;
  }

  /** Places the marks over `targets` and the aimed enemy where `units` draws them, as seen from `camera`. Call once per frame, after the world view and `aimAt`. */
  public update(world: World, targets: readonly MarkedTarget[], units: UnitLayer | null, tickFraction: number, camera: THREE.Camera): void {
    const seconds = (world.tickCount + tickFraction) / TICKS_PER_SECOND;
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.count = 0;
    this.ring.visible = false;
    const { aimed } = this;
    if (aimed && this.locate(world, aimed, units, tickFraction)) {
      if (aimed.unit) this.placeRing(seconds);
      this.addHead(aimed, seconds, true);
    }
    for (const target of targets) {
      const isAimed = aimed !== null && aimed.unit?.id === target.unit?.id && aimed.building?.id === target.building?.id;
      if (!isAimed && this.locate(world, target, units, tickFraction)) this.addHead(target, seconds, false);
    }
    for (const mesh of [this.edges, this.heads]) {
      mesh.count = this.count;
      mesh.visible = this.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.heads.instanceColor) this.heads.instanceColor.needsUpdate = true;
  }

  /** True when there is anything to draw this frame. */
  public get any(): boolean {
    return this.count > 0;
  }

  /** Puts the feet of `target` (the middle of a building's floor) into `at`; false when it is not shown. */
  private locate(world: World, { unit, building }: MarkedTarget, units: UnitLayer | null, tickFraction: number): boolean {
    if (unit) {
      if (!units || units.isHidden(unit)) return false;
      units.placeOf(world, unit, tickFraction, this.at);
      return true;
    }
    if (!building) return false;
    const { width, height } = OBJECT_KINDS[building.kind];
    this.at.set(building.tx + width / 2, floorHeight(world.map, building.kind, building.tx, building.ty), building.ty + height / 2);
    this.at.y += buildingBarHeight(world, building);
    return true;
  }

  private placeRing(seconds: number): void {
    this.ring.position.copy(this.at).y += 0.04;
    this.ring.rotation.y = seconds * TARGET_MARK_CONFIG.turnsPerSecond * Math.PI * 2;
    this.ring.visible = true;
  }

  /** Adds an arrowhead over `at`. */
  private addHead({ unit, building }: MarkedTarget, seconds: number, aimed: boolean): void {
    const c = TARGET_MARK_CONFIG;
    if (this.count >= c.capacity) return;
    const growth = Math.min(c.maxGrowth, Math.max(1, this.eye.distanceTo(this.at) / c.fullSizeDistance));
    const scale = growth * (building ? c.buildingScale : 1) * (aimed ? c.aimedScale : 1);
    if (unit) this.at.y += HEALTH_BAR_CONFIG.unitHeight + (isMounted(unit.kind) ? HEALTH_BAR_CONFIG.horseHeight : 0);
    this.at.y += c.gap + scale * (c.height * 0.71 + c.dip * (0.5 + 0.5 * Math.sin(seconds * c.dipsPerSecond * Math.PI * 2)));
    this.turn.setFromAxisAngle(UP, Math.atan2(this.eye.x - this.at.x, this.eye.z - this.at.z));
    this.matrix.compose(this.at, this.turn, this.size.setScalar(scale));
    this.edges.setMatrixAt(this.count, this.matrix);
    this.heads.setMatrixAt(this.count, this.matrix);
    this.heads.setColorAt(this.count, this.color.set(aimed ? c.aimedColor : c.color));
    this.count++;
  }

  /** Instanced flat arrowheads pointing down, centred on their middle, turned to the camera when placed. */
  private createHeads(name: string, halfWidth: number, height: number, color: number, order: number): THREE.InstancedMesh {
    const shape = new THREE.Shape([
      new THREE.Vector2(0, -height / 2), new THREE.Vector2(halfWidth, height / 2),
      new THREE.Vector2(0, height * 0.24), new THREE.Vector2(-halfWidth, height / 2),
    ]);
    const material = new THREE.MeshBasicMaterial({ color, depthTest: false, side: THREE.DoubleSide });
    const mesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(shape), material, TARGET_MARK_CONFIG.capacity);
    mesh.name = name;
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(mesh);
    return mesh;
  }
}
