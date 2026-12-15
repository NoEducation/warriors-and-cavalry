// A small pole and pennant on top of a building in its owner's colour, so a war match shows whose is whose.
import * as THREE from 'three';
import { Footprint } from '../sim/footprint';
import { ObjectKind } from '../sim/object-kind';
import type { Owner } from '../sim/owner';
import { playerPalette } from './player-colors';

/** Banner sizes in world units; frozen, tune by editing the source. */
export const OWNER_BANNER_CONFIG = Object.freeze({
  poleHeight: 0.9,
  poleRadius: 0.03,
  poleColor: 0x5a4632,
  flagWidth: 0.45,
  flagHeight: 0.28,
});

/** Kinds that carry no banner: wall pieces and stairs, too many and too small to need one. */
const NO_BANNER: readonly ObjectKind[] = [ObjectKind.Wall, ObjectKind.Stairs];

export class OwnerBanner {
  /**
   * Adds a banner named `owner-banner` in `owner`'s colour on top of `mesh`, the building mesh of a `kind` (in its own
   * coordinates, origin at its footprint's corner); nothing for a wall piece or stairs. It is a child of `mesh`, so it
   * is disposed with it.
   */
  public static attach(mesh: THREE.Object3D, owner: Owner, kind: ObjectKind, upgraded = false): void {
    if (NO_BANNER.includes(kind)) return;
    const c = OWNER_BANNER_CONFIG;
    const top = new THREE.Box3().setFromObject(mesh).max.y - mesh.position.y;
    const { width, height } = Footprint.of(kind, 0, 0);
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
      if (upgraded) banner.position.set(0.2, top - 0.4, 0.2);
      else banner.position.set(0.55, top - 0.4, 0.5);
    } else banner.position.set(width / 2, top, height / 2);
    mesh.add(banner);
  }
}
