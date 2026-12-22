import * as THREE from 'three';
import { expect, it } from 'vitest';
import { BuildingMeshFactory } from '../src/render/building-mesh-factory';
import { OWNER_BANNER_CONFIG, OwnerBanner } from '../src/render/owner-banner';
import { ObjectKind } from '../src/sim/object-kind';

it('stands the banner on the roof of a building, never floating over its yard', () => {
  for (const kind of [ObjectKind.Barracks, ObjectKind.Blacksmith, ObjectKind.Tower, ObjectKind.Gate]) {
    const mesh = new BuildingMeshFactory().create(kind);
    (mesh.material as THREE.Material).side = THREE.DoubleSide;
    mesh.updateMatrixWorld();
    OwnerBanner.attach(mesh, 0, kind);
    const { x, y, z } = mesh.getObjectByName('owner-banner')!.position;
    // Part of the building is within the pole's radius of its foot.
    const near = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dz) => {
      const from = new THREE.Vector3(x + dx * OWNER_BANNER_CONFIG.poleRadius, 9, z + dz * OWNER_BANNER_CONFIG.poleRadius);
      return new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0)).intersectObject(mesh, false)[0]?.point.y ?? -9;
    }));
    expect(Math.max(...near)).toBeGreaterThanOrEqual(y - 0.05);
  }
});
