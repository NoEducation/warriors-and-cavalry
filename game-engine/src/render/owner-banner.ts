// A small pole and pennant on top of a building in its owner's colour, so a war match shows whose is whose.
import * as THREE from 'three';
import { ObjectKind } from '../sim/object-kind';
import type { KeepStage } from '../sim/keep-stage';
import type { Owner } from '../sim/owner';
import { STAND_HEIGHTS } from '../sim/stand-height';
import { WALL_KINDS } from '../sim/wall-kind';
import { playerPalette } from './player-colors';

/** Banner sizes in world units; frozen, tune by editing the source. */
export const OWNER_BANNER_CONFIG = Object.freeze({
  poleHeight: 0.9,
  poleRadius: 0.03,
  poleColor: 0x5a4632,
  flagWidth: 0.45,
  flagHeight: 0.28,
  /** How far the pole's foot is sunk into the roof it stands on. */
  sink: 0.08,
});

/** Kinds that carry no banner: wall pieces and stairs, too many and too small to need one. */
const NO_BANNER: readonly ObjectKind[] = [...WALL_KINDS, ObjectKind.Stairs];

export class OwnerBanner {
  /**
   * Adds a banner named `owner-banner` in `owner`'s colour on the highest point of `mesh`, the building mesh of a `kind` (in its own
   * coordinates, origin at its footprint's corner); nothing for a wall piece or stairs. It is a child of `mesh`, so it
   * is disposed with it.
   */
  public static attach(mesh: THREE.Object3D, owner: Owner, kind: ObjectKind, stage: KeepStage = 0): void {
    if (NO_BANNER.includes(kind)) return;
    const c = OWNER_BANNER_CONFIG;
    const peak = peakOf(mesh);
    const banner = new THREE.Group();
    banner.name = 'owner-banner';
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(c.poleRadius, c.poleRadius, c.poleHeight, 6),
      new THREE.MeshLambertMaterial({ color: c.poleColor }),
    );
    pole.position.y = c.poleHeight / 2;
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(c.flagWidth, c.flagHeight, 0.02),
      new THREE.MeshLambertMaterial({ color: playerPalette(owner).banner }),
    );
    flag.position.set(c.flagWidth / 2, c.poleHeight - c.flagHeight / 2, 0);
    banner.add(pole, flag);
    if (kind === ObjectKind.Keep) {
      // Anchor the pole on a parapet instead of floating above the hall.
      if (stage === 2) banner.position.set(0.9, STAND_HEIGHTS.gothicTowerRoof + 0.2, 1.51);
      else if (stage === 1) banner.position.set(0.2, peak.y - 0.4, 0.2);
      else banner.position.set(0.55, peak.y - 0.4, 0.5);
    } else banner.position.set(peak.x, peak.y - c.sink, peak.z);
    mesh.add(banner);
  }
}

/** The highest vertex of the building `mesh`, in its own coordinates. */
function peakOf(mesh: THREE.Object3D): THREE.Vector3 {
  const peak = new THREE.Vector3(0, -Infinity, 0);
  mesh.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const position = (node.geometry as THREE.BufferGeometry).getAttribute('position');
    for (let i = 0; i < position.count; i++) if (position.getY(i) > peak.y) peak.fromBufferAttribute(position, i);
  });
  return peak;
}
