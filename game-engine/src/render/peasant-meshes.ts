// One instanced mesh per peasant body part, filled anew each frame and grown when the peasants outgrow it.
import * as THREE from 'three';
import { createFigureMaterial } from './figure/figure-material';
import { PeasantGeometryFactory } from './peasant-geometry-factory';
import { PeasantPart } from './peasant-parts';
import type { PeasantPartMatrices } from './peasant-rig';

/** Parts whose white vertices take a colour per instance. */
const TINTED: readonly PeasantPart[] = [
  PeasantPart.Torso,
  PeasantPart.Arm,
  PeasantPart.Hat,
  PeasantPart.Hood,
  PeasantPart.Helmet,
  PeasantPart.ArcherHood,
  PeasantPart.Shield,
  PeasantPart.HeaterShield,
  PeasantPart.Gambeson,
  PeasantPart.FeatheredCap,
  PeasantPart.Crest,
  PeasantPart.Surcoat,
  PeasantPart.Pavise,
  PeasantPart.HorseCloth,
  PeasantPart.HorsePlume,
  PeasantPart.Pennon,
  PeasantPart.Sash,
  PeasantPart.Cape,
  PeasantPart.HorseBlanket,
  // The horse's coat: the tint tells a light horse from a warhorse.
  PeasantPart.HorseBody,
  PeasantPart.HorseNeck,
  PeasantPart.HorseLeg,
  PeasantPart.HorseThigh,
  PeasantPart.LightHorseHead,
];
/** Parts every peasant has two of. */
const PAIRED: readonly PeasantPart[] = [PeasantPart.Leg, PeasantPart.Shin, PeasantPart.Arm, PeasantPart.Forearm];
/** How many of a part a horse has, where it is not one. */
const HORSE_COUNTS: ReadonlyMap<PeasantPart, number> = new Map([[PeasantPart.HorseLeg, 2], [PeasantPart.HorseThigh, 2], [PeasantPart.HorseShin, 4]]);
/** A soldier's gear, which peasants never carry. */
const SOLDIER_GEAR: readonly PeasantPart[] = [
  PeasantPart.Jerkin,
  PeasantPart.Mane,
  PeasantPart.Mantle,
  PeasantPart.WarAxe,
  PeasantPart.Spear,
  PeasantPart.Bow,
  PeasantPart.Knife,
  PeasantPart.Helmet,
  PeasantPart.ArcherHood,
  PeasantPart.Quiver,
  PeasantPart.Shield,
  PeasantPart.KnightHelm,
  PeasantPart.Sword,
  PeasantPart.HeaterShield,
  PeasantPart.Plate,
  PeasantPart.WingedSpear,
  PeasantPart.Hauberk,
  PeasantPart.FullQuiver,
  PeasantPart.Longbow,
  PeasantPart.Gambeson,
  PeasantPart.FeatheredCap,
  PeasantPart.Crest,
  PeasantPart.Surcoat,
  PeasantPart.Crossbow,
  PeasantPart.Pavise,
  PeasantPart.Lance,
  PeasantPart.RiderLegs,
  PeasantPart.HorseBody,
  PeasantPart.HorseCloth,
  PeasantPart.HorseNeck,
  PeasantPart.HorseLeg,
  PeasantPart.HorseShin,
  PeasantPart.HorseThigh,
  PeasantPart.HorseTail,
  PeasantPart.HorsePlume,
  PeasantPart.Pennon,
  PeasantPart.HorseTack,
  PeasantPart.HorseHead,
  PeasantPart.PaddedCollar,
  PeasantPart.SteelShoulders,
  PeasantPart.WhetstonePouch,
  PeasantPart.Sash,
  PeasantPart.Cape,
  PeasantPart.LightRiderLegs,
  PeasantPart.HorseBlanket,
  PeasantPart.HorseSaddle,
  PeasantPart.LightHorseHead,
  PeasantPart.Arrow,
  PeasantPart.Bolt,
  PeasantPart.CrossbowString,
];
/** The parts peasants are drawn from. */
export const PEASANT_PARTS: readonly PeasantPart[] = Object.values(PeasantPart).filter((p) => !SOLDIER_GEAR.includes(p));
/** The parts soldiers and raiders are drawn from. */
export const UNIT_PARTS: readonly PeasantPart[] = [
  ...PAIRED,
  PeasantPart.Torso,
  PeasantPart.Head,
  ...SOLDIER_GEAR,
];
const PART_NAMES = new Map<PeasantPart, string>(Object.entries(PeasantPart).map(([name, part]) => [part, name]));

export class PeasantMeshes {
  private readonly full = new Map<PeasantPart, THREE.BufferGeometry>();
  private readonly light = new Map<PeasantPart, THREE.BufferGeometry>();
  /** The shapes in use: `full` or `light`. */
  private geometries = this.full;
  private readonly meshes = new Map<PeasantPart, THREE.InstancedMesh>();
  private readonly counts = new Map<PeasantPart, number>();
  private readonly material = createFigureMaterial();

  /** Creates one mesh per part of `parts`, with room for `capacity` figures, inside `group`, named `<prefix>-<part>`. */
  public constructor(
    private readonly group: THREE.Group,
    private capacity: number,
    private readonly prefix = 'peasant',
    private readonly parts: readonly PeasantPart[] = PEASANT_PARTS,
  ) {
    const factory = new PeasantGeometryFactory();
    for (const part of parts) {
      this.full.set(part, factory.create(part));
      this.light.set(part, factory.create(part, true));
    }
    this.createMeshes();
  }

  /** Makes room for `peasants` peasants (the room doubles until it fits). Call before `begin`; may replace meshes. */
  public ensure(peasants: number): void {
    if (peasants <= this.capacity) return;
    while (this.capacity < peasants) this.capacity *= 2;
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
    for (const part of this.parts) this.counts.set(part, 0);
  }

  /** Adds one instance of `part` at `matrix`, coloured `color` (sRGB) for tinted parts. Call between begin and end. */
  public push(part: PeasantPart, matrix: THREE.Matrix4, color?: THREE.Color): void {
    const mesh = this.meshes.get(part)!;
    const index = this.counts.get(part)!;
    mesh.setMatrixAt(index, matrix);
    if (color && mesh.instanceColor) mesh.setColorAt(index, color);
    this.counts.set(part, index + 1);
  }

  /** Adds the body every figure has, posed as `at` says: limbs, coat and head, with coat and sleeves in `coat`. */
  public pushBody(at: PeasantPartMatrices, coat: THREE.Color): void {
    this.push(PeasantPart.Leg, at.leftLeg);
    this.push(PeasantPart.Leg, at.rightLeg);
    this.push(PeasantPart.Shin, at.leftShin);
    this.push(PeasantPart.Shin, at.rightShin);
    this.pushUpperBody(at, coat);
  }

  /** Adds the body from the waist up, for a figure whose legs are drawn otherwise (a rider). */
  public pushUpperBody(at: PeasantPartMatrices, coat: THREE.Color): void {
    this.push(PeasantPart.Arm, at.leftArm, coat);
    this.push(PeasantPart.Arm, at.rightArm, coat);
    this.push(PeasantPart.Forearm, at.leftForearm);
    this.push(PeasantPart.Forearm, at.rightForearm);
    this.push(PeasantPart.Torso, at.torso, coat);
    this.push(PeasantPart.Head, at.head);
  }

  /** Ends a frame: shows the instances pushed since `begin`, hiding empty parts (no draw call). */
  public end(): void {
    for (const [part, mesh] of this.meshes) {
      mesh.count = this.counts.get(part) ?? 0;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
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
    for (const part of this.parts) {
      const room = (HORSE_COUNTS.get(part) ?? (PAIRED.includes(part) ? 2 : 1)) * this.capacity;
      const mesh = new THREE.InstancedMesh(this.geometries.get(part)!, this.material, room);
      mesh.name = `${this.prefix}-${PART_NAMES.get(part)!.toLowerCase()}`;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // Created up front, so the shader does not change while playing.
      if (TINTED.includes(part)) mesh.setColorAt(0, new THREE.Color(0xffffff));
      mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false;
      // Peasants move every frame, so bounds computed once would go stale; the layer leaves out those out of view.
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
