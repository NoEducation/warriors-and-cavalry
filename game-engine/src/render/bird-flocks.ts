// Flocks of birds that circle over the forests by day and now and then settle in the treetops; at night they roost. Drawn only; the simulation
// never knows about them.
import * as THREE from 'three';
import type { World } from '../sim/world';
import { BIRD_CONFIG, birdPosition, planFlocks, type FlockPlan } from './bird-flight';
import { SkyClock } from './sky-clock';
import type { WorldLayer } from './world-layer';

/** Longest frame step the flight advances by, so a stalled tab does not make the birds jump. */
const MAX_STEP = 0.1;
/** The darkness from which no bird flies. */
const ROOSTING = 0.5;
/** Seconds ahead used to find which way a bird is heading. */
const LOOK_AHEAD = 0.05;

export class BirdFlocks implements WorldLayer {
  /** Add this to the scene; holds the bird meshes. */
  public readonly object = new THREE.Group();
  private readonly plans: FlockPlan[];
  private readonly bodies: THREE.InstancedMesh;
  private readonly leftWings: THREE.InstancedMesh;
  private readonly rightWings: THREE.InstancedMesh;
  private readonly material = new THREE.MeshBasicMaterial({ color: BIRD_CONFIG.color, side: THREE.DoubleSide });
  private readonly clock = new THREE.Clock();
  private readonly here = new THREE.Vector3();
  private readonly ahead = new THREE.Vector3();
  private readonly dummy = new THREE.Object3D();
  private elapsed = 0;

  /** Plans and builds the flocks of `world`, which roost when `sky` is dark. Call once per world; `dispose` frees them. */
  public constructor(world: World, private readonly sky: SkyClock = new SkyClock()) {
    this.plans = planFlocks(world);
    const total = this.plans.reduce((n, p) => n + p.birds, 0);
    this.bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.06, 0.18), this.material, total);
    // Wings hinge on the body's side: their geometry reaches outwards from the origin.
    this.leftWings = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.015, 0.1).translate(-0.09, 0, 0), this.material, total);
    this.rightWings = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.015, 0.1).translate(0.09, 0, 0), this.material, total);
    for (const mesh of [this.bodies, this.leftWings, this.rightWings]) {
      mesh.frustumCulled = false; // instances move far from the origin the bounds were built around
      this.object.add(mesh);
    }
    this.pose();
  }

  /** Seconds of flight so far. */
  public get time(): number {
    return this.elapsed;
  }

  /** Moves the birds on by the wall-clock time since the last frame, or hides them in the dark. Call once per frame. */
  public update(world: World): void {
    this.object.visible = this.sky.darkness(world) < ROOSTING;
    this.advance(this.clock.getDelta());
  }

  /** Moves the birds on by `seconds` (at most 0.1). Call from `update`, or directly in tests. */
  public advance(seconds: number): void {
    this.elapsed += Math.min(MAX_STEP, Math.max(0, seconds));
    this.pose();
  }

  /** Removes the birds and frees their geometry and material. Call once. */
  public dispose(): void {
    this.object.clear();
    for (const mesh of [this.bodies, this.leftWings, this.rightWings]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.material.dispose();
  }

  private pose(): void {
    const d = this.dummy;
    let i = 0;
    for (const plan of this.plans) {
      for (let bird = 0; bird < plan.birds; bird++, i++) {
        const flap = birdPosition(plan, bird, this.elapsed, this.here);
        birdPosition(plan, bird, this.elapsed + LOOK_AHEAD, this.ahead);
        const dx = this.ahead.x - this.here.x;
        const dz = this.ahead.z - this.here.z;
        const heading = dx * dx + dz * dz > 1e-8 ? Math.atan2(dx, dz) : bird;
        d.position.copy(this.here);
        d.rotation.set(0, heading, 0);
        d.updateMatrix();
        this.bodies.setMatrixAt(i, d.matrix);
        d.rotation.set(0, heading, -flap);
        d.updateMatrix();
        this.leftWings.setMatrixAt(i, d.matrix);
        d.rotation.set(0, heading, flap);
        d.updateMatrix();
        this.rightWings.setMatrixAt(i, d.matrix);
      }
    }
    for (const mesh of [this.bodies, this.leftWings, this.rightWings]) mesh.instanceMatrix.needsUpdate = true;
  }
}
