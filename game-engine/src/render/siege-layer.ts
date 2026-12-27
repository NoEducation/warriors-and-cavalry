import * as THREE from 'three';
import { COMBAT_CONFIG } from '../sim/combat-config';
import type { FlyingRock } from '../sim/battlefield';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import { disposeObject } from './dispose-object';
import { FigureView } from './figure-view';
import { type SiegeAction, SiegeModel } from './siege-model';
import { strikeTarget } from './strike-position';
import { unitSpreadOffset } from './unit-render-config';
import { walkHeight } from './walk-height';

export class SiegeLayer {
  private readonly engines = new Map<number, SiegeModel>();
  private readonly rocks = new Map<FlyingRock, THREE.Mesh>();
  private readonly to = new THREE.Vector3();

  /** Attach models and projectiles to the army scene. */
  public constructor(private readonly parent: THREE.Group) {}

  /** Place a living engine with the same interpolation as the selection ring; `shown` is false out of the player's sight. */
  public draw(unit: UnitView, position: THREE.Vector3, heading: number, action: SiegeAction, shown = true): void {
    let model = this.engines.get(unit.id);
    if (!model || model.level !== unit.level) {
      if (model) this.remove(model);
      model = new SiegeModel(unit);
      this.engines.set(unit.id, model);
      this.parent.add(model);
    }
    model.visible = shown;
    model.position.copy(position);
    model.rotation.y = heading;
    model.pose(action);
  }

  /** Follow each launched stone independently of its engine, drawing those over ground `view`'s player sees. */
  public update(world: World, fraction: number, view = new FigureView()): void {
    for (const [id, model] of this.engines) {
      if (world.unitById(id)) continue;
      this.remove(model);
      this.engines.delete(id);
    }
    for (const [shot, mesh] of this.rocks) {
      if (world.rocks.includes(shot)) continue;
      mesh.removeFromParent();
      disposeObject(mesh);
      this.rocks.delete(shot);
    }
    for (const shot of world.rocks) {
      let mesh = this.rocks.get(shot);
      if (!mesh) {
        mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2), new THREE.MeshLambertMaterial({ color: 0x69655c }));
        mesh.name = 'catapult-rock';
        this.parent.add(mesh);
        this.rocks.set(shot, mesh);
      }
      const { aim, unitId } = shot;
      const t = (world.tickCount + fraction - shot.launch) / COMBAT_CONFIG.rockFlightTicks;
      const x = aim.fromTx + 0.5 + unitSpreadOffset(unitId, 0);
      const z = aim.fromTy + 0.5 + unitSpreadOffset(unitId, 1);
      strikeTarget(world, aim, this.to);
      this.to.y += 0.5;
      mesh.position.set(x, walkHeight(world, aim.fromTx, aim.fromTy) + 1.3, z).lerp(this.to, t);
      mesh.position.y += 4 * (1.8 + 0.2 * Math.hypot(this.to.x - x, this.to.z - z)) * t * (1 - t);
      mesh.rotation.x = 8 * t;
      mesh.visible = view.shows(undefined, mesh.position);
    }
  }

  private remove(model: SiegeModel): void {
    model.removeFromParent();
    disposeObject(model);
  }

  /** Free every engine and airborne stone when the world closes. */
  public dispose(): void {
    for (const model of this.engines.values()) disposeObject(model);
    for (const mesh of this.rocks.values()) disposeObject(mesh);
    this.engines.clear();
    this.rocks.clear();
  }
}
