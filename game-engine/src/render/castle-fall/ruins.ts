// What is left of a fallen castle for a while: charred beams and heaps of stone where its buildings stood.
import * as THREE from 'three';
import { OBJECT_KINDS } from '../../sim/object-kind';
import { hash2 } from '../../sim/rng';
import { isWall } from '../../sim/wall-kind';
import type { BurningBuilding } from './castle-falls';
import { ruinHeight } from './fall-timeline';

/** Pieces of ruin per tile, and on a piece of wall. */
const PER_TILE = 2.4;
const PER_WALL = 3;
const BEAM = 0x1d1815;
const STONE = 0x3b3733;

interface Piece {
  readonly fire: BurningBuilding;
  readonly matrix: THREE.Matrix4;
  readonly y: number;
  readonly color: number;
}

export class Ruins {
  /** Add this to the scene. */
  public readonly object = new THREE.Group();
  private readonly geometry = new THREE.BoxGeometry(1, 1, 1);
  private readonly material = new THREE.MeshLambertMaterial({ flatShading: true });
  private mesh: THREE.InstancedMesh | null = null;
  private pieces: Piece[] = [];

  /** Shows the ruins of `fires`, each lying on the ground `heightAt` gives. Call when they change. */
  public show(fires: readonly BurningBuilding[], heightAt: (x: number, z: number) => number): void {
    this.mesh?.removeFromParent();
    this.mesh?.dispose();
    this.pieces = fires.flatMap((fire) => piecesOf(fire, heightAt));
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, Math.max(1, this.pieces.length));
    this.mesh.count = this.pieces.length;
    this.mesh.frustumCulled = false;
    const color = new THREE.Color();
    this.pieces.forEach((piece, i) => this.mesh!.setColorAt(i, color.set(piece.color)));
    this.object.add(this.mesh);
  }

  /** Raises the ruins out of the falling buildings, and sinks them in the end. Call once per frame. */
  public update(seconds: number): void {
    if (!this.mesh) return;
    this.pieces.forEach(({ fire, matrix, y }, i) => {
      const up = ruinHeight(fire, seconds);
      matrix.elements[13] = y - (1 - up) * 0.9;
      this.mesh!.setMatrixAt(i, matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Frees the model. Call once. */
  public dispose(): void {
    this.object.clear();
    this.mesh?.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}

/** The pieces of one building's ruin, as they lie once it is down: beams at every angle, and every third a stone. */
function piecesOf(fire: BurningBuilding, heightAt: (x: number, z: number) => number): Piece[] {
  const { id, kind, tx, ty } = fire.object;
  const { width, height } = OBJECT_KINDS[kind];
  const count = isWall(kind) ? PER_WALL : Math.round(PER_TILE * width * height);
  const dummy = new THREE.Object3D();
  return Array.from({ length: count }, (_, i) => {
    const luck = (salt: number): number => hash2(0x6b0d + salt, id, i);
    const stone = i % 3 === 0;
    const x = tx + width * (0.1 + 0.8 * luck(1));
    const z = ty + height * (0.1 + 0.8 * luck(2));
    const y = heightAt(x, z) + (stone ? 0.05 : 0.1);
    dummy.position.set(x, y, z);
    dummy.rotation.set((luck(3) - 0.5) * 0.9, luck(4) * Math.PI * 2, (luck(5) - 0.5) * 0.7);
    if (stone) dummy.scale.set(0.18 + 0.22 * luck(6), 0.12 + 0.18 * luck(7), 0.18 + 0.2 * luck(8));
    else dummy.scale.set(0.07, 0.07, 0.5 + 0.7 * luck(6));
    dummy.updateMatrix();
    return { fire, matrix: dummy.matrix.clone(), y, color: stone ? STONE : BEAM };
  });
}
