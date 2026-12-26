// The indicator on the ground under the cursor: corner brackets round the hovered tile or footprint, coloured by what a
// click would do; a ring on every spot soldiers would take; and a red cross where they cannot go. Drawn over the
// finished picture (see `PixelRenderer.renderOver`), so it is as clear at night as by day.
import * as THREE from 'three';
import type { Footprint } from '../sim/footprint';
import type { GameMap } from '../sim/game-map';
import { MAPGEN_CONFIG } from '../sim/map-generator';
import type { TileCoord } from '../sim/tile-coord';
import { isTopLevel } from '../sim/walk-rules';
import type { World } from '../sim/world';
import { groundAt } from './ground-height-at';
import { onRoof, walkHeight } from './walk-height';

/** Look of the indicator (tiles, sRGB); frozen, tune by editing the source. */
export const TILE_HIGHLIGHT_CONFIG = Object.freeze({
  /** Height above the ground, so it does not flicker into the terrain. */
  lift: 0.05,
  color: 0xf4e6c4,
  /** Where soldiers will go. */
  move: 0x9be564,
  /** Round an enemy building a right click attacks. */
  attack: 0xff5a4a,
  /** Where soldiers cannot go. */
  blocked: 0xff3a24,
  /** The dark rim that keeps it readable on any ground. */
  rim: 0x1a0f08,
  /** Length of a bracket's arms (at most this share of the side), and the width of its strokes. */
  arm: 0.3,
  stroke: 0.07,
  rimWidth: 0.045,
  /** Half the size of the cross. */
  cross: 0.27,
  /** Strokes widen from this camera distance on, up to `maxGrowth` times, so they stay visible from afar. */
  fullSizeDistance: 24,
  maxGrowth: 2.5,
  ringInner: 0.17,
  ringOuter: 0.26,
  /** Most spots ringed at once. */
  spots: 128,
});

/** Two strokes at each of 4 corners or of the cross, each a rim and a face of up to `PIECES` quads. */
const PIECES = 2;
const MAX_VERTICES = 8 * 2 * PIECES * 6;

type HeightAt = (x: number, z: number) => number;
type Stroke = readonly [x0: number, z0: number, x1: number, z1: number];

export class TileHighlight {
  /** Add this to the scene drawn over the picture once. */
  public readonly object = new THREE.Group();
  private readonly brackets: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly positions = new THREE.BufferAttribute(new Float32Array(MAX_VERTICES * 3), 3);
  private readonly colors = new THREE.BufferAttribute(new Float32Array(MAX_VERTICES * 3), 3);
  private readonly rings: THREE.InstancedMesh;
  private readonly eye = new THREE.Vector3();
  private followed = false;
  private readonly face = new THREE.Color();
  private readonly rim = new THREE.Color(TILE_HIGHLIGHT_CONFIG.rim);
  private readonly matrix = new THREE.Matrix4();
  private count = 0;

  /** Starts hidden. */
  public constructor() {
    const c = TILE_HIGHLIGHT_CONFIG;
    const geometry = new THREE.BufferGeometry().setAttribute('position', this.positions).setAttribute('color', this.colors);
    this.brackets = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false, side: THREE.DoubleSide }));
    this.brackets.name = 'tile-brackets';
    const ring = new THREE.RingGeometry(c.ringInner, c.ringOuter, 20).rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(ring, new THREE.MeshBasicMaterial({ color: c.move, depthTest: false }), c.spots);
    this.rings.name = 'tile-spots';
    this.rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rings.count = 0;
    for (const part of [this.rings, this.brackets]) {
      part.frustumCulled = false; // bounds change every time the indicator moves
      this.object.add(part);
    }
    this.object.visible = false;
  }

  /** Sizes the strokes for `camera`. Call once per frame before showing anything. */
  public follow(camera: THREE.Camera): void {
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.followed = true;
  }

  /**
   * Puts brackets round the corners of `footprint` (a single tile is a 1 x 1 footprint) in `color`, following the
   * ground, and makes them visible. Call per frame for the hovered footprint.
   */
  public showFootprint(map: GameMap, footprint: Footprint, color: number = TILE_HIGHLIGHT_CONFIG.color): void {
    const { tx, ty, width, height } = footprint;
    const { arm } = TILE_HIGHLIGHT_CONFIG;
    const strokes: Stroke[] = [];
    const [ax, az] = [arm * Math.min(width, 2), arm * Math.min(height, 2)];
    for (const [x, sx] of [[tx, 1], [tx + width, -1]]) {
      for (const [z, sz] of [[ty, 1], [ty + height, -1]]) strokes.push([x, z, x + sx * ax, z], [x, z, x, z + sz * az]);
    }
    this.draw(strokes, color, (x, z) => surfaceAt(map, x, z), tx + width / 2, ty + height / 2);
    this.rings.count = 0;
  }

  /** Shows that soldiers will go to `tile`, with a ring on each of `spots` they take up. Call per frame. */
  public showMove(world: World, tile: Footprint, spots: readonly TileCoord[]): void {
    this.showFootprint(world.map, tile, TILE_HIGHLIGHT_CONFIG.move);
    const ringed = new Set<number>();
    for (const { tx, ty } of spots) {
      const key = ty * world.map.width + tx;
      if (ringed.has(key) || ringed.size >= TILE_HIGHLIGHT_CONFIG.spots) continue;
      const { x, z } = onRoof(world, tx, ty, { x: tx + 0.5, z: ty + 0.5 });
      this.rings.setMatrixAt(ringed.size, this.matrix.makeTranslation(x, walkHeight(world, tx, ty) + TILE_HIGHLIGHT_CONFIG.lift, z));
      ringed.add(key);
    }
    this.rings.count = ringed.size;
    this.rings.instanceMatrix.needsUpdate = true;
  }

  /** Shows a red cross on `tile`: soldiers cannot go there. Call per frame. */
  public showBlocked(world: World, { tx, ty }: TileCoord): void {
    const { cross, blocked } = TILE_HIGHLIGHT_CONFIG;
    const size = cross * Math.sqrt(this.growthAt(tx + 0.5, 0, ty + 0.5));
    const [x, z] = [tx + 0.5, ty + 0.5];
    const top = isTopLevel(world.walkClass(tx, ty)) ? walkHeight(world, tx, ty) : null;
    const strokes: Stroke[] = [[x - size, z - size, x + size, z + size], [x - size, z + size, x + size, z - size]];
    this.draw(strokes, blocked, (px, pz) => top ?? surfaceAt(world.map, px, pz), x, z);
    this.rings.count = 0;
  }

  /** Hides the indicator, e.g. when no tile is hovered or the map changes. */
  public hide(): void {
    this.object.visible = false;
  }

  /** Draws `strokes` on the ground `heightAt` gives: first all their rims, then their faces in `color`, so no rim crosses a face. */
  private draw(strokes: readonly Stroke[], color: number, heightAt: HeightAt, cx: number, cz: number): void {
    const c = TILE_HIGHLIGHT_CONFIG;
    const half = (c.stroke / 2) * this.growthAt(cx, heightAt(cx, cz), cz);
    this.face.set(color);
    this.count = 0;
    for (const stroke of strokes) this.addStroke(stroke, half + c.rimWidth * (half / c.stroke) * 2, this.rim, heightAt);
    for (const stroke of strokes) this.addStroke(stroke, half, this.face, heightAt);
    this.brackets.geometry.setDrawRange(0, this.count);
    this.positions.needsUpdate = true;
    this.colors.needsUpdate = true;
    this.object.visible = true;
  }

  /** Adds one straight stroke with square ends reaching `half` past them. */
  private addStroke([x0, z0, x1, z1]: Stroke, half: number, color: THREE.Color, heightAt: HeightAt): void {
    const length = Math.hypot(x1 - x0, z1 - z0) || 1;
    const [ux, uz] = [((x1 - x0) / length) * half, ((z1 - z0) / length) * half];
    const at = (t: number): [number, number] => [x0 - ux + (x1 - x0 + 2 * ux) * t, z0 - uz + (z1 - z0 + 2 * uz) * t];
    for (let i = 0; i < PIECES; i++) {
      const [ax, az] = at(i / PIECES);
      const [bx, bz] = at((i + 1) / PIECES);
      const corners = [[ax - uz, az + ux], [ax + uz, az - ux], [bx + uz, bz - ux], [bx - uz, bz + ux]];
      for (const corner of [0, 1, 2, 0, 2, 3]) {
        const [x, z] = corners[corner];
        this.positions.setXYZ(this.count, x, heightAt(x, z) + TILE_HIGHLIGHT_CONFIG.lift, z);
        this.colors.setXYZ(this.count++, color.r, color.g, color.b);
      }
    }
  }

  private growthAt(x: number, y: number, z: number): number {
    const { fullSizeDistance, maxGrowth } = TILE_HIGHLIGHT_CONFIG;
    if (!this.followed) return 1;
    return Math.min(maxGrowth, Math.max(1, Math.hypot(this.eye.x - x, this.eye.y - y, this.eye.z - z) / fullSizeDistance));
  }
}

/** The ground, or the sea over it. */
function surfaceAt(map: GameMap, x: number, z: number): number {
  return Math.max(MAPGEN_CONFIG.seaLevel, groundAt(map, x, z));
}
