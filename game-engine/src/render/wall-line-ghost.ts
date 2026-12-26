// Translucent preview of a dragged wall line: one instanced mesh of green pieces that would be built, one of red.
import * as THREE from 'three';
import { ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { WallLinePreview } from '../sim/wall-builder';
import { WALL_KINDS, type WallKind } from '../sim/wall-kind';
import { WALL_LINE_CONFIG } from '../sim/wall-line';
import type { World } from '../sim/world';
import type { BuildingMeshFactory } from './building-mesh-factory';
import { floorHeight } from './floor-height';
import { GHOST_CONFIG } from './ghost-config';

export class WallLineGhost {
  /** Add this to the scene once; shows the pieces of the line while one is shown. */
  public readonly object = new THREE.Group();
  /** One piece of every kind of wall. */
  private readonly geometries: ReadonlyMap<WallKind, THREE.BufferGeometry>;
  private readonly okPieces: THREE.InstancedMesh;
  private readonly blockedPieces: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Matrix4();

  /** Builds both meshes once from `factory`'s wall pieces, with room for the longest line; starts hidden. */
  public constructor(factory: BuildingMeshFactory) {
    this.geometries = new Map(WALL_KINDS.map((kind) => {
      const model = factory.create(kind);
      (model.material as THREE.Material).dispose();
      return [kind, model.geometry];
    }));
    this.okPieces = this.createPieces(GHOST_CONFIG.okColor);
    this.blockedPieces = this.createPieces(GHOST_CONFIG.blockedColor);
    this.object.add(this.okPieces, this.blockedPieces);
    this.object.visible = false;
  }

  /**
   * Shows a piece on each tile of `preview` on `world`'s terrain, green where one would be placed and red elsewhere.
   * Cheap enough to call per frame while dragging.
   */
  public show(world: World, preview: WallLinePreview): void {
    for (const pieces of [this.okPieces, this.blockedPieces]) pieces.geometry = this.geometries.get(preview.kind)!;
    let ok = 0;
    let blocked = 0;
    preview.tiles.forEach((tile, i) => {
      const y = floorHeight(world.map, preview.kind, tile.tx, tile.ty);
      this.matrix.makeTranslation(tile.tx, y, tile.ty);
      if (preview.kind === ObjectKind.ThinWall) this.turnAlong(preview.tiles, i);
      if (preview.placeable[i]) this.okPieces.setMatrixAt(ok++, this.matrix);
      else this.blockedPieces.setMatrixAt(blocked++, this.matrix);
    });
    this.setPieces(this.okPieces, ok);
    this.setPieces(this.blockedPieces, blocked);
    this.object.visible = true;
  }

  /** Turns the piece on tile `i` of a thin wall's line, placed by the matrix, the way the line runs there; on a diagonal it is as much longer. */
  private turnAlong(tiles: readonly TileCoord[], i: number): void {
    const [from, to] = i + 1 < tiles.length ? [tiles[i], tiles[i + 1]] : [tiles[i - 1] ?? tiles[i], tiles[i]];
    const [dx, dz] = [to.tx - from.tx, to.ty - from.ty];
    if (dz === 0) return;
    this.matrix.multiply(this.turn.makeTranslation(0.5, 0, 0.5));
    this.matrix.multiply(this.turn.makeRotationY(Math.atan2(-dz, dx)));
    this.matrix.multiply(this.turn.makeScale(Math.hypot(dx, dz), 1, 1));
    this.matrix.multiply(this.turn.makeTranslation(-0.5, 0, -0.5));
  }

  /** Hides every piece. Cheap; call every frame no wall drag is in progress. */
  public hide(): void {
    this.okPieces.count = 0;
    this.blockedPieces.count = 0;
    this.object.visible = false;
  }

  /** Removes both meshes and frees their geometry and materials. Call once when the ghost is no longer needed. */
  public dispose(): void {
    this.object.clear();
    for (const geometry of this.geometries.values()) geometry.dispose();
    for (const pieces of [this.okPieces, this.blockedPieces]) {
      (pieces.material as THREE.Material).dispose();
      pieces.dispose();
    }
  }

  private createPieces(color: number): THREE.InstancedMesh {
    const material = new THREE.MeshLambertMaterial({
      color,
      transparent: true,
      opacity: GHOST_CONFIG.opacity,
      depthWrite: false,
      flatShading: true,
    });
    const pieces = new THREE.InstancedMesh(this.geometries.get(ObjectKind.Wall)!, material, WALL_LINE_CONFIG.maxTiles);
    pieces.count = 0;
    // The instances move every frame, so a bounding sphere computed once would cull the wrong pieces.
    pieces.frustumCulled = false;
    // Draw after other translucent meshes (the water plane), which would otherwise be blended over the ghost.
    pieces.renderOrder = 1;
    return pieces;
  }

  /** Draws the first `count` instances of `pieces`, whose matrices were just written. */
  private setPieces(pieces: THREE.InstancedMesh, count: number): void {
    pieces.count = count;
    pieces.instanceMatrix.needsUpdate = true;
  }
}
