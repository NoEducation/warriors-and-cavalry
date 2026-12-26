// A small health bar over every damaged unit and building: a dark back with a coloured fill for what is left.
import * as THREE from 'three';
import { wallScale, walkLift } from '../sim/stand-height';
import type { MapObject } from '../sim/map-object';
import { OBJECT_KINDS } from '../sim/object-kind';
import { RAIDERS } from '../sim/owner';
import { ALL_SEEN, type Sight } from '../sim/sight';
import { isMounted } from '../sim/unit-kind';
import { unitStats } from '../sim/unit-levels';
import { isWall } from '../sim/wall-kind';
import type { World } from '../sim/world';
import { THIN_WALL_SIZES } from './buildings/thin-wall-shape';
import { floorHeight } from './floor-height';
import type { UnitLayer } from './unit-layer';
import type { WorldLayer } from './world-layer';

/** Health bar sizes (tiles) and colours (sRGB); frozen, tune by editing the source. */
export const HEALTH_BAR_CONFIG = Object.freeze({
  capacity: 256,
  thickness: 0.07,
  unitWidth: 0.5,
  /** Height of a unit's bar above its feet. */
  unitHeight: 1.05,
  /** How much higher a horseman's bar is. */
  horseHeight: 0.5,
  /** A building's bar is this share of its footprint's width, at `buildingHeight` per footprint tile above its floor. */
  buildingShare: 0.8,
  buildingHeight: 0.7,
  back: 0x1c1a18,
  friend: 0x6cc04a,
  foe: 0xd8442f,
});

/** How high above its floor the health bar of the building `object` hangs; marks over a building start from it too. */
export function buildingBarHeight(world: World, object: MapObject): number {
  const { width, height } = OBJECT_KINDS[object.kind];
  if (!isWall(object.kind)) return HEALTH_BAR_CONFIG.buildingHeight * Math.max(width, height);
  const hp = world.buildingHitPoints(object.id) ?? { current: 1, max: 1 };
  return (walkLift(object.kind, 0, 0) || THIN_WALL_SIZES.height) * wallScale(hp) + HEALTH_BAR_CONFIG.buildingHeight;
}

export class HealthBars implements WorldLayer {
  /** Add this to the scene; the back and fill meshes (`health-back`, `health-fill`). */
  public readonly object = new THREE.Group();
  private readonly geometry = new THREE.BoxGeometry(1, HEALTH_BAR_CONFIG.thickness, HEALTH_BAR_CONFIG.thickness);
  private readonly backMaterial = new THREE.MeshBasicMaterial({ color: HEALTH_BAR_CONFIG.back });
  private readonly fillMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private readonly back: THREE.InstancedMesh;
  private readonly fill: THREE.InstancedMesh;
  private readonly feet = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  private count = 0;

  /** Bars over the units `units` draws, and over the buildings `sight` sees. */
  public constructor(private readonly units: UnitLayer, private readonly sight: Sight = ALL_SEEN) {
    this.back = this.createMesh('health-back', this.backMaterial);
    this.fill = this.createMesh('health-fill', this.fillMaterial);
    this.fill.setColorAt(0, this.color.set(0xffffff));
  }

  /** Shows a bar over every damaged unit and building of `world`. Call once per frame, after the unit layer. */
  public update(world: World, tickFraction: number): void {
    this.count = 0;
    for (const unit of world.units()) {
      const max = unitStats(unit.kind, unit.level, unit.skills).hitPoints;
      if (unit.hitPoints >= max || unit.hitPoints <= 0 || this.units.isHidden(unit)) continue;
      this.units.placeOf(world, unit, tickFraction, this.feet);
      this.feet.y += HEALTH_BAR_CONFIG.unitHeight + (isMounted(unit.kind) ? HEALTH_BAR_CONFIG.horseHeight : 0);
      this.add(this.feet, HEALTH_BAR_CONFIG.unitWidth, unit.hitPoints / max, unit.owner !== RAIDERS);
    }
    for (const object of world.objects()) {
      const hp = world.buildingHitPoints(object.id);
      if (!hp || hp.current >= hp.max || !this.sight.seesObject(object)) continue;
      const { width, height } = OBJECT_KINDS[object.kind];
      const lift = buildingBarHeight(world, object);
      this.feet.set(object.tx + width / 2, floorHeight(world.map, object.kind, object.tx, object.ty) + lift, object.ty + height / 2);
      this.add(this.feet, width * HEALTH_BAR_CONFIG.buildingShare, hp.current / hp.max, true);
    }
    for (const mesh of [this.back, this.fill]) {
      mesh.count = this.count;
      mesh.visible = this.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.fill.instanceColor) this.fill.instanceColor.needsUpdate = true;
  }

  /** Frees the geometry and materials. Call once. */
  public dispose(): void {
    this.geometry.dispose();
    this.backMaterial.dispose();
    this.fillMaterial.dispose();
    this.back.dispose();
    this.fill.dispose();
    this.object.clear();
  }

  /** One bar centred on `at`, `width` long, filled to `share` from its left end. */
  private add(at: THREE.Vector3, width: number, share: number, friend: boolean): void {
    if (this.count >= HEALTH_BAR_CONFIG.capacity) return;
    this.back.setMatrixAt(this.count, this.matrix.makeScale(width, 1, 1).setPosition(at));
    const filled = width * share;
    this.matrix.makeScale(filled, 1.3, 1.3).setPosition(at.x - (width - filled) / 2, at.y, at.z);
    this.fill.setMatrixAt(this.count, this.matrix);
    this.fill.setColorAt(this.count, this.color.set(friend ? HEALTH_BAR_CONFIG.friend : HEALTH_BAR_CONFIG.foe));
    this.count++;
  }

  private createMesh(name: string, material: THREE.Material): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.geometry, material, HEALTH_BAR_CONFIG.capacity);
    mesh.name = name;
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.object.add(mesh);
    return mesh;
  }
}
