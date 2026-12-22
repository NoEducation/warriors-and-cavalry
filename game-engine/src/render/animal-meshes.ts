// One instanced mesh per animal body part, filled anew each frame and grown when the animals outgrow it.
import * as THREE from 'three';
import { createFigureMaterial } from './figure/figure-material';
import { AnimalGeometryFactory } from './animal-geometry-factory';
import { AnimalPart } from './animal-parts';

/** The parts of every animal. */
export const ANIMAL_PARTS: readonly AnimalPart[] = Object.values(AnimalPart);
/** Parts an animal has four of. */
const QUADRUPLE: readonly AnimalPart[] = [AnimalPart.DeerLeg, AnimalPart.DeerShin, AnimalPart.WolfLeg, AnimalPart.WolfShin];
const PART_NAMES = new Map<AnimalPart, string>(Object.entries(AnimalPart).map(([name, part]) => [part, name]));

export class AnimalMeshes {
  private readonly full = new Map<AnimalPart, THREE.BufferGeometry>();
  private readonly light = new Map<AnimalPart, THREE.BufferGeometry>();
  /** The shapes in use: `full` or `light`. */
  private geometries = this.full;
  private readonly meshes = new Map<AnimalPart, THREE.InstancedMesh>();
  private readonly counts = new Map<AnimalPart, number>();
  private readonly material = createFigureMaterial();

  /** Creates one mesh per part with room for `capacity` animals inside `group`, named `animal-<part>`. */
  public constructor(
    private readonly group: THREE.Group,
    private capacity: number,
  ) {
    const factory = new AnimalGeometryFactory();
    for (const part of ANIMAL_PARTS) {
      this.full.set(part, factory.create(part));
      this.light.set(part, factory.create(part, true));
    }
    this.createMeshes();
  }

  /** Makes room for `animals` animals (the room doubles until it fits). Call before `begin`; may replace meshes. */
  public ensure(animals: number): void {
    if (animals <= this.capacity) return;
    while (this.capacity < animals) this.capacity *= 2;
    this.disposeMeshes();
    this.createMeshes();
  }

  /** Starts a frame: every part is empty again, in its full shape or, unless `detailed`, its light one. */
  public begin(detailed: boolean): void {
    const shapes = detailed ? this.full : this.light;
    if (shapes !== this.geometries) {
      this.geometries = shapes;
      for (const [part, mesh] of this.meshes) mesh.geometry = shapes.get(part)!;
    }
    for (const part of ANIMAL_PARTS) this.counts.set(part, 0);
  }

  /** Adds one instance of `part` at `matrix`. Call between begin and end. */
  public push(part: AnimalPart, matrix: THREE.Matrix4): void {
    const index = this.counts.get(part)!;
    this.meshes.get(part)!.setMatrixAt(index, matrix);
    this.counts.set(part, index + 1);
  }

  /** Ends a frame: shows the instances pushed since `begin`, hiding empty parts (no draw call). */
  public end(): void {
    for (const [part, mesh] of this.meshes) {
      mesh.count = this.counts.get(part) ?? 0;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Removes and frees every mesh, geometry and the material. Call once. */
  public dispose(): void {
    this.disposeMeshes();
    for (const shapes of [this.full, this.light]) {
      for (const geometry of shapes.values()) geometry.dispose();
      shapes.clear();
    }
    this.material.dispose();
  }

  private createMeshes(): void {
    for (const part of ANIMAL_PARTS) {
      const room = QUADRUPLE.includes(part) ? 4 * this.capacity : this.capacity;
      const mesh = new THREE.InstancedMesh(this.geometries.get(part)!, this.material, room);
      mesh.name = `animal-${PART_NAMES.get(part)!.toLowerCase()}`;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false;
      // Animals move every frame, so bounds computed once would go stale; the layer leaves out those out of view.
      mesh.frustumCulled = false;
      this.meshes.set(part, mesh);
      this.group.add(mesh);
    }
  }

  private disposeMeshes(): void {
    for (const mesh of this.meshes.values()) {
      this.group.remove(mesh);
      mesh.dispose();
    }
    this.meshes.clear();
  }
}
