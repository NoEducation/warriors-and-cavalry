import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BuildingLayer } from '../src/render/building-layer';
import { BuildingMeshFactory } from '../src/render/building-mesh-factory';
import { CastleFalls } from '../src/render/castle-fall/castle-falls';
import { CastleFireLayer } from '../src/render/castle-fall/castle-fire-layer';
import { TorchLights } from '../src/render/night/torch-lights';
import type { UnitCorpses } from '../src/render/unit-corpses';
import { UnitLayer } from '../src/render/unit-layer';
import { ALL_SEEN, type Sight } from '../src/sim/sight';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { run } from './combat-world';
import { keepId, KEEPS, teamWorld } from './team-world';

const NIGHT = 1600; // 22:00

/** A match of three whose second castle falls, drawn for a player with `sight`. */
class Scene {
  public readonly world: World = teamWorld([1, 2, 3]);
  public readonly falls = new CastleFalls(this.world);
  public readonly lights = new TorchLights();
  public readonly buildings: BuildingLayer;
  public readonly fire: CastleFireLayer;

  public constructor(sight: Sight = ALL_SEEN, tick = 0) {
    run(this.world, tick);
    this.buildings = new BuildingLayer(this.world, new BuildingMeshFactory(), sight, this.falls);
    this.fire = new CastleFireLayer(this.falls, this.lights, sight);
    this.draw();
    this.world.apply({ type: 'demolish', objectId: keepId(this.world, 1) }, 1);
    this.draw();
  }

  public draw(): void {
    this.falls.update(this.world, 0);
    this.lights.clear();
    this.buildings.update(this.world);
    this.fire.update(this.world, 0);
  }

  public play(seconds: number): void {
    run(this.world, seconds * 10);
    this.draw();
  }

  /** How high the fallen Keep still stands; null once it is down. */
  public keepTop(): number | null {
    const pivot = this.buildings.object.children[0].children[0];
    return pivot ? new THREE.Box3().setFromObject(pivot).max.y : null;
  }

  public dispose(): void {
    this.buildings.dispose();
    this.fire.dispose();
    this.falls.dispose();
    this.lights.dispose();
  }
}

describe('CastleFireLayer', () => {
  it('burns a fallen Keep down instead of taking it away at once', () => {
    const scene = new Scene();
    scene.play(0.5);
    expect(scene.buildings.buildingCount).toBe(2);
    expect(scene.fire.visible).toHaveLength(1);
    const standing = scene.keepTop()!;
    scene.play(1.5);
    expect(scene.keepTop()!).toBeLessThan(standing);
    scene.play(2);
    expect(scene.keepTop()).toBeNull();
    expect(scene.fire.visible).toHaveLength(1);
    scene.play(60);
    expect(scene.fire.visible).toHaveLength(0);
    scene.dispose();
  });

  it('brings the bodies on a roof down with the building', () => {
    const scene = new Scene();
    const { tx, ty } = KEEPS[1];
    expect(scene.falls.collapsedAt(tx, ty)).toBe(0);
    scene.play(4);
    expect(scene.falls.collapsedAt(tx, ty)).toBe(1);
    expect(scene.falls.collapsedAt(tx - 1, ty)).toBe(0);
    const units = new UnitLayer(undefined, scene.falls);
    const corpses = (units as unknown as { corpses: UnitCorpses }).corpses;
    corpses.begin();
    corpses.see(900, UnitKind.Archer, 1, new THREE.Vector3(tx + 1.5, 3, ty + 1.5), 0);
    corpses.end(scene.world.tickCount);
    units.update(scene.world, 0);
    const box = new THREE.Box3();
    units.object.traverse((node) => {
      if (!(node instanceof THREE.InstancedMesh)) return;
      const matrix = new THREE.Matrix4();
      for (let i = 0; i < node.count; i++) {
        node.getMatrixAt(i, matrix);
        const at = new THREE.Vector3().setFromMatrixPosition(matrix);
        if (Math.abs(at.x - tx - 1.5) < 1 && Math.abs(at.z - ty - 1.5) < 1) box.expandByPoint(at);
      }
    });
    expect(box.isEmpty()).toBe(false);
    expect(box.max.y).toBeLessThan(1.6);
    units.dispose();
    scene.dispose();
  });

  it('lights up the night, not the day', () => {
    const day = new Scene();
    day.play(2);
    expect(day.lights.burning).toBe(0);
    day.dispose();
    const night = new Scene(ALL_SEEN, NIGHT);
    night.play(2);
    expect(night.lights.burning).toBe(1);
    night.dispose();
  });

  it('shows nothing of a castle that falls out of sight', () => {
    const hidden: Sight = { ...ALL_SEEN, seesObject: ({ tx, ty }) => tx !== KEEPS[1].tx || ty !== KEEPS[1].ty };
    const scene = new Scene(hidden, NIGHT);
    scene.play(2);
    expect(scene.fire.visible).toHaveLength(0);
    expect(scene.lights.burning).toBe(0);
    expect(scene.keepTop()).toBeNull();
    scene.dispose();
  });
});
