// Translucent preview of the building about to be placed, tinted by whether it fits.
import * as THREE from 'three';
import type { Facing } from '../sim/facing';
import type { ObjectKind } from '../sim/object-kind';
import type { PlacementPreview } from '../sim/placement-preview';
import type { World } from '../sim/world';
import type { BuildingMeshFactory } from './building-mesh-factory';
import { floorHeight } from './floor-height';
import { GHOST_CONFIG } from './ghost-config';

export class PlacementGhost {
  /** Add this to the scene once; holds the ghost building while one is shown. */
  public readonly object = new THREE.Group();
  /**
   * The ghost's own translucent material, shared by every model it shows; placed buildings keep theirs. It ignores the
   * building's vertex colours, so the whole ghost shows the tint.
   */
  private readonly material = new THREE.MeshLambertMaterial({
    transparent: true,
    opacity: GHOST_CONFIG.opacity,
    depthWrite: false,
    flatShading: true,
  });
  private model: THREE.Mesh | null = null;
  private modelKind: ObjectKind | null = null;
  /** The facing the model was made with; null for kinds that do not turn. */
  private modelFacing: Facing | null = null;
  private tintedOk: boolean | null = null;

  /** Builds ghost meshes with `factory`; starts hidden. */
  public constructor(private readonly factory: BuildingMeshFactory) {
    this.object.visible = false;
  }

  /**
   * Shows the ghost for `preview` on `world`'s terrain, green when it fits, red otherwise, turned to the preview's
   * facing. Call per frame: the mesh is rebuilt only when the kind or the facing changes.
   */
  public show(world: World, preview: PlacementPreview): void {
    const { kind } = preview;
    const facing = preview.facing ?? null;
    if (this.modelKind !== kind || this.modelFacing !== facing) this.rebuild(kind, facing);
    if (this.tintedOk !== preview.ok) {
      this.material.color.setHex(preview.ok ? GHOST_CONFIG.okColor : GHOST_CONFIG.blockedColor);
      this.tintedOk = preview.ok;
    }
    this.object.position.set(preview.tx, floorHeight(world.map, preview.kind, preview.tx, preview.ty), preview.ty);
    this.object.visible = true;
  }

  /** Hides the ghost, e.g. when no build tool is selected or no tile is hovered. */
  public hide(): void {
    this.object.visible = false;
  }

  /** Replaces the model with a fresh mesh of `kind` (turned to `facing`) drawn with the ghost's material. */
  private rebuild(kind: ObjectKind, facing: Facing | null): void {
    if (this.model) {
      this.object.remove(this.model);
      this.model.geometry.dispose(); // the material is the ghost's own and stays
    }
    const model = this.factory.create(kind, facing ?? undefined);
    (model.material as THREE.Material).dispose();
    model.material = this.material;
    // Draw after other translucent meshes (the water plane), which would otherwise be blended over the ghost.
    model.renderOrder = 1;
    this.object.add(model);
    this.model = model;
    this.modelKind = kind;
    this.modelFacing = facing;
  }
}
