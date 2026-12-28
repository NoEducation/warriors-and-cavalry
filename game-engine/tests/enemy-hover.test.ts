import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { attackedBy, attackTargetAt } from '../src/game/attack-target';
import { EnemyHover } from '../src/game/enemy-hover';
import type { Pointer } from '../src/input/pointer';
import { TargetMarks } from '../src/render/target-marks';
import { TileHighlight } from '../src/render/tile-highlight';
import { UnitLayer } from '../src/render/unit-layer';
import { WallTargetHighlight } from '../src/render/wall-target-highlight';
import { ObjectKind } from '../src/sim/object-kind';
import { ALL_SEEN } from '../src/sim/sight';
import type { TileCoord } from '../src/sim/tile-coord';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { combatWorld } from './combat-world';
import { warWorld } from './match-world';

/** A hover over `world` with `ids` selected, the camera south of and above (12, 12), and what it draws on. */
class Scene {
  public readonly marks = new TargetMarks();
  public readonly units = new UnitLayer();
  public readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
  public aiming = false;
  private readonly ndc = new THREE.Vector2();
  private readonly hover: EnemyHover;
  private readonly tile: { value: TileCoord | null } = { value: null };

  public constructor(private readonly world: World, ids: readonly number[], x = 12.5, z = 12.5) {
    this.camera.position.set(x, 9, z + 9);
    this.camera.lookAt(x, 0, z);
    this.camera.updateMatrixWorld();
    this.units.update(world, 1);
    this.hover = new EnemyHover({
      pointer: { ndc: this.ndc } as unknown as Pointer, marks: this.marks, outline: new TileHighlight(), wallHighlight: new WallTargetHighlight(),
      commanded: () => ids, orderTile: () => this.tile.value,
      shownAt: (w, unit, out) => !this.units.isHidden(unit) && this.units.placeOf(w, unit, 1, out) !== undefined,
      onAim: (aiming) => (this.aiming = aiming),
    });
  }

  /** Points at the chest of unit `id`, with the ground seen past it on `tile`. */
  public pointAt(id: number, tile: TileCoord): void {
    const chest = this.units.placeOf(this.world, this.world.unitById(id)!, 1, new THREE.Vector3());
    chest.y += 0.7;
    const { x, y } = chest.project(this.camera);
    this.ndc.set(x, y);
    this.look(tile);
  }

  public look(tile: TileCoord): void {
    this.tile.value = tile;
    this.hover.update(this.camera, this.world);
    this.marks.update(this.world, [], this.units, 1, this.camera);
  }

  public get aimedId(): number | undefined {
    return this.hover.aimed(this.world)?.id;
  }

  public get ringShown(): boolean {
    return this.marks.scene.getObjectByName('target-ring')!.visible;
  }
}

describe('EnemyHover', () => {
  it('lights the enemy whose body is under the cursor, though the ground there is tiles behind it', () => {
    const world = combatWorld();
    const mine = world.spawnUnit(0, UnitKind.Spearman, 3, 3).id;
    const foe = world.spawnUnit(1, UnitKind.Spearman, 12, 12).id;
    const scene = new Scene(world, [mine]);
    scene.pointAt(foe, { tx: 12, ty: 10 });
    expect([scene.aimedId, scene.ringShown, scene.aiming, scene.marks.any]).toEqual([foe, true, true, true]);
  });

  it('lights nothing without soldiers selected, over own soldiers, and for siege engines, which cannot fight soldiers', () => {
    const world = combatWorld();
    const ram = world.spawnUnit(0, UnitKind.BatteringRam, 3, 3).id;
    const mine = world.spawnUnit(0, UnitKind.Spearman, 14, 12).id;
    const foe = world.spawnUnit(1, UnitKind.Spearman, 12, 12).id;
    for (const [ids, over] of [[[], foe], [[ram], foe], [[mine], mine]] as const) {
      const scene = new Scene(world, ids);
      scene.pointAt(over, { tx: 20, ty: 20 });
      expect([scene.ringShown, scene.aiming]).toEqual([false, false]);
    }
  });

  it('passes over an enemy standing far behind the ground or wall under the cursor', () => {
    const world = combatWorld();
    const mine = world.spawnUnit(0, UnitKind.Spearman, 3, 3).id;
    const foe = world.spawnUnit(1, UnitKind.Spearman, 12, 12).id;
    const scene = new Scene(world, [mine]);
    scene.pointAt(foe, { tx: 12, ty: 18 });
    expect(scene.aimedId).toBeUndefined();
  });
});

describe('attack targets', () => {
  it('is the enemy building on the tile, with an arrowhead over it and no ring', () => {
    const world = warWorld();
    const mine = world.spawnUnit(0, UnitKind.Spearman, 60, 60).id;
    const keep = [...world.objects()].find((o) => o.kind === ObjectKind.Keep && o.owner === 1)!;
    const tile = { tx: keep.tx + 1, ty: keep.ty + 1 };
    expect(attackTargetAt(world, [mine], tile, null, ALL_SEEN)).toEqual({ building: keep });
    const scene = new Scene(world, [mine], keep.tx, keep.ty);
    scene.look(tile);
    expect([scene.marks.any, scene.ringShown, scene.aiming]).toEqual([true, false, true]);
  });

  it('marks what soldiers were ordered to attack even unselected, and what selected ones fight on their own', () => {
    const world = combatWorld();
    const sent = world.spawnUnit(0, UnitKind.Spearman, 2, 2).id;
    const guard = world.spawnUnit(0, UnitKind.Spearman, 25, 25).id;
    const far = world.spawnUnit(1, UnitKind.Knight, 16, 2).id;
    const near = world.spawnUnit(1, UnitKind.Spearman, 26, 25).id; // no Knight: it would fell the guard at once
    world.apply({ type: 'orderAttack', unitIds: [sent], targetUnitId: far });
    world.tick();
    const marked = (selected: number[]): (number | undefined)[] => attackedBy(world, selected, ALL_SEEN).map((t) => t.unit?.id);
    expect(marked([])).toEqual([far]);
    expect(marked([guard, sent])).toEqual([far, near]);
    world.apply({ type: 'orderMove', unitIds: [sent], tx: 2, ty: 8 });
    expect(marked([])).toEqual([]);
  });
});
