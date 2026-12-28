// The buildings of a fallen castle on their way down: they blacken, shake, lean and drop into the ground.
import * as THREE from 'three';
import { OBJECT_KINDS } from '../../sim/object-kind';
import { hash2 } from '../../sim/rng';
import { disposeObject } from '../dispose-object';
import type { BurningBuilding } from './castle-falls';
import { burning, collapsed, FALL_CONFIG } from './fall-timeline';

/** How black a building gets before it comes down: the share of its colour left. */
const CHARRED = 0.22;
/** How far a falling building shakes, in tiles. */
const SHAKE = 0.045;

interface Collapsing {
  readonly fire: BurningBuilding;
  /** Stands in the middle of the footprint, so the building leans about its own middle. */
  readonly pivot: THREE.Group;
  readonly floor: number;
  /** How deep it must drop to be out of sight. */
  readonly depth: number;
  readonly paints: ReadonlyArray<{ readonly color: THREE.Color; readonly fresh: THREE.Color }>;
}

export class CollapsingBuildings {
  /** Add this to the scene; holds one child per falling building. */
  public readonly object = new THREE.Group();
  private readonly falling = new Set<Collapsing>();

  /** Takes over `mesh`, the drawn building of `fire` with its origin at its footprint's corner, and frees it when it is down. */
  public take(mesh: THREE.Object3D, fire: BurningBuilding): void {
    const { width, height } = OBJECT_KINDS[fire.object.kind];
    const floor = mesh.position.y;
    const pivot = new THREE.Group();
    pivot.position.set(fire.x, floor, fire.z);
    mesh.position.set(-width / 2, 0, -height / 2);
    pivot.add(mesh);
    this.object.add(pivot);
    const depth = new THREE.Box3().setFromObject(pivot).max.y - floor + Math.max(width, height) * FALL_CONFIG.lean + 0.3;
    this.falling.add({ fire, pivot, floor, depth, paints: paintsOf(mesh) });
  }

  /** Brings every building as far down as it is at `seconds`. Call once per frame. */
  public update(seconds: number): void {
    for (const building of this.falling) {
      const { fire, pivot, floor, depth, paints } = building;
      const down = collapsed(fire, seconds);
      if (down >= 1) {
        this.falling.delete(building);
        this.object.remove(pivot);
        disposeObject(pivot);
        continue;
      }
      const { id } = fire.object;
      const black = Math.min(1, Math.max(0, (seconds - fire.from) / (fire.falls - fire.from)));
      const left = 1 - (1 - CHARRED) * black;
      for (const { color, fresh } of paints) color.copy(fresh).multiplyScalar(left);
      const shake = SHAKE * burning(fire, seconds) * black * black;
      pivot.position.set(fire.x + shake * Math.sin(seconds * 47 + id), floor - depth * down, fire.z + shake * Math.sin(seconds * 41 + id * 2));
      const lean = FALL_CONFIG.lean * down;
      pivot.rotation.set(lean * (hash2(0x7a11, id, 0) * 2 - 1), 0, lean * (hash2(0x7a11, id, 1) * 2 - 1));
    }
  }

  /** Frees every building still falling. Call once. */
  public dispose(): void {
    disposeObject(this.object);
    this.object.clear();
    this.falling.clear();
  }
}

/** The colour of every material under `mesh`, and what it was at first. Buildings do not share materials. */
function paintsOf(mesh: THREE.Object3D): Collapsing['paints'] {
  const paints: Array<{ color: THREE.Color; fresh: THREE.Color }> = [];
  mesh.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const materials: THREE.Material[] = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      if ('color' in material && material.color instanceof THREE.Color) paints.push({ color: material.color, fresh: material.color.clone() });
    }
  });
  return paints;
}
