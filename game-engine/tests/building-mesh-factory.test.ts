import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BuildingMeshFactory } from '../src/render/building-mesh-factory';
import { keepRoofAt } from '../src/render/buildings/keep-shape';
import { WheatFarmShape } from '../src/render/buildings/wheat-farm-shape';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';
import { isWall } from '../src/sim/wall-kind';
import { EN } from '../src/i18n/messages';

/** Float32 rounding slack for shapes that fill their footprint exactly (walls and gates). */
const EPSILON = 1e-6;
const BUILDABLE_KINDS = Object.values(ObjectKind).filter((kind) => OBJECT_KINDS[kind].buildable);

/** Most triangles a building may have: walls get built by the hundred, so they stay lean. */
function triangleBudget(kind: ObjectKind): number {
  if (kind === ObjectKind.GreatWall) return 800; // more courses, and a band round the top
  if (isWall(kind)) return 640; // a lone wall: battlements on all four sides
  if (kind === ObjectKind.Keep) return 6500; // one per player: separate stones and battlements round every roof
  if (kind === ObjectKind.GreatGate) return 6500; // one or two per castle: a keep's detail over 2 x 2 tiles
  return 5000;
}

function meshCount(group: THREE.Object3D): number {
  let count = 0;
  group.traverse((node) => {
    if (node instanceof THREE.Mesh) count++;
  });
  return count;
}

function triangleCount(group: THREE.Object3D): number {
  let count = 0;
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const geometry = node.geometry as THREE.BufferGeometry;
    count += (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
  });
  return count;
}

function size(kind: ObjectKind): THREE.Vector3 {
  return new THREE.Box3().setFromObject(new BuildingMeshFactory().create(kind)).getSize(new THREE.Vector3());
}

/** Whether a ray from `origin` along `direction` hits `mesh`. */
function hits(mesh: THREE.Mesh, origin: THREE.Vector3, direction: THREE.Vector3): boolean {
  mesh.updateMatrixWorld();
  return new THREE.Raycaster(origin, direction).intersectObject(mesh).length > 0;
}

describe('BuildingMeshFactory', () => {
  const factory = new BuildingMeshFactory();

  it('has nineteen buildable kinds', () => {
    expect(BUILDABLE_KINDS).toHaveLength(19);
  });

  it('creates a non-empty group within its triangle budget and within the footprint for every buildable kind', () => {
    for (const kind of BUILDABLE_KINDS) {
      const info = OBJECT_KINDS[kind];
      const group = factory.create(kind);
      expect(meshCount(group), EN.names.objects[kind]).toBeGreaterThan(0);
      expect(triangleCount(group), EN.names.objects[kind]).toBeLessThanOrEqual(triangleBudget(kind));
      const box = new THREE.Box3().setFromObject(group);
      expect(box.min.x, EN.names.objects[kind]).toBeGreaterThanOrEqual(-EPSILON);
      expect(box.min.z, EN.names.objects[kind]).toBeGreaterThanOrEqual(-EPSILON);
      expect(box.max.x, EN.names.objects[kind]).toBeLessThanOrEqual(info.width + EPSILON);
      expect(box.max.z, EN.names.objects[kind]).toBeLessThanOrEqual(info.height + EPSILON);
    }
  });

  it('reaches at least 1.5 below the floor with every shape', () => {
    for (const kind of BUILDABLE_KINDS) {
      const box = new THREE.Box3().setFromObject(factory.create(kind));
      expect(box.min.y, EN.names.objects[kind]).toBeLessThanOrEqual(-1.5);
    }
  });

  it('makes each building one mesh: one merged geometry with vertex colours, one flat-shaded Lambert material', () => {
    for (const kind of BUILDABLE_KINDS) {
      const name = EN.names.objects[kind];
      const model = factory.create(kind);
      expect(meshCount(model), name).toBe(1);
      const meshes: THREE.Mesh[] = [];
      model.traverse((node) => {
        if (node instanceof THREE.Mesh) meshes.push(node);
      });
      const [mesh] = meshes;
      expect(mesh.geometry.getAttribute('color'), name).toBeDefined();
      expect(mesh.geometry.getAttribute('color').count, name).toBe(mesh.geometry.getAttribute('position').count);
      const surface = mesh.geometry.getAttribute('surface');
      expect(surface.count, name).toBe(mesh.geometry.getAttribute('position').count);
      expect(surface.array.some((id) => id > 0), name).toBe(true);
      expect(mesh.material, name).toBeInstanceOf(THREE.MeshLambertMaterial);
      const material = mesh.material as THREE.MeshLambertMaterial;
      expect(material.vertexColors, name).toBe(true);
      expect(material.flatShading, name).toBe(true);
    }
  });

  it('copies a variant it has made before, so disposing or turning one mesh leaves the next alone', () => {
    const own = new BuildingMeshFactory();
    const first = own.create(ObjectKind.Wall, undefined, {}, ['north']);
    const before = Array.from(first.geometry.getAttribute('position').array);
    first.geometry.translate(5, 5, 5);
    first.geometry.dispose();
    const second = own.create(ObjectKind.Wall, undefined, {}, ['north']);
    expect(Array.from(second.geometry.getAttribute('position').array)).toEqual(before);
    expect(second.material).not.toBe(first.material);
    const other = own.create(ObjectKind.Wall, undefined, {}, ['north', 'south']);
    expect(other.geometry.getAttribute('position').count).toBeGreaterThan(second.geometry.getAttribute('position').count);
  });

  it('throws for a tree', () => {
    expect(() => factory.create(ObjectKind.Tree)).toThrow();
  });

  it('makes the Keep wider than the Hovel', () => {
    const keep = size(ObjectKind.Keep);
    const hovel = size(ObjectKind.Hovel);
    expect(keep.x).toBeGreaterThan(hovel.x);
    expect(keep.z).toBeGreaterThan(hovel.z);
  });

  it('fills the whole tile with a Wall so neighbouring pieces join', () => {
    const box = new THREE.Box3().setFromObject(factory.create(ObjectKind.Wall));
    expect(box.min.x).toBeCloseTo(0);
    expect(box.min.z).toBeCloseTo(0);
    expect(box.max.x).toBeCloseTo(1);
    expect(box.max.z).toBeCloseTo(1);
  });

  it('makes the Tower taller than the Wall', () => {
    expect(size(ObjectKind.Tower).y).toBeGreaterThan(size(ObjectKind.Wall).y);
  });

  it('opens an east-west Gate along x and closes it along z at mid-height', () => {
    const gate = factory.create(ObjectKind.Gate, 'east');
    expect(hits(gate, new THREE.Vector3(-1, 0.5, 0.5), new THREE.Vector3(1, 0, 0))).toBe(false);
    expect(hits(gate, new THREE.Vector3(0.5, 0.5, -1), new THREE.Vector3(0, 0, 1))).toBe(true);
  });

  it('opens a north-south Gate along z and closes it along x at mid-height', () => {
    const gate = factory.create(ObjectKind.Gate, 'north');
    expect(hits(gate, new THREE.Vector3(0.5, 0.5, -1), new THREE.Vector3(0, 0, 1))).toBe(false);
    expect(hits(gate, new THREE.Vector3(-1, 0.5, 0.5), new THREE.Vector3(1, 0, 0))).toBe(true);
  });

  it('opens a Gate east-west when no passage is given', () => {
    const gate = factory.create(ObjectKind.Gate);
    expect(hits(gate, new THREE.Vector3(-1, 0.5, 0.5), new THREE.Vector3(1, 0, 0))).toBe(false);
  });

  it('makes the Wheat farm wider than the Hovel', () => {
    const farm = size(ObjectKind.WheatFarm);
    const hovel = size(ObjectKind.Hovel);
    expect(farm.x).toBeGreaterThan(hovel.x);
    expect(farm.z).toBeGreaterThan(hovel.z);
  });
});

/** Fewest triangles each building must have, so none stays a handful of plain boxes. */
const DETAIL_FLOOR: ReadonlyArray<readonly [ObjectKind, number]> = [
  [ObjectKind.Hovel, 1500],
  [ObjectKind.WoodcutterHut, 1500],
  [ObjectKind.Keep, 3500],
  [ObjectKind.Wall, 400],
  [ObjectKind.ThinWall, 100],
  [ObjectKind.LowWall, 200],
  [ObjectKind.GreatWall, 450],
  [ObjectKind.Gate, 1000],
  [ObjectKind.Tower, 2000],
  [ObjectKind.RoundTower, 2000],
  [ObjectKind.GreatGate, 2500],
  [ObjectKind.Quarry, 1500],
  [ObjectKind.WheatFarm, 3000],
  [ObjectKind.Stairs, 400],
  [ObjectKind.Barracks, 3000],
  [ObjectKind.IronMine, 1500],
  [ObjectKind.Blacksmith, 1500],
  [ObjectKind.Armourer, 1500],
  [ObjectKind.SiegeWorkshop, 2000],
];

describe('building detail', () => {
  it('keeps an upgraded Keep in its footprint and within 9000 triangles', () => {
    const keep = new BuildingMeshFactory().create(ObjectKind.Keep, undefined, {}, undefined, 1);
    expect(triangleCount(keep)).toBeLessThanOrEqual(9000);
    const box = new THREE.Box3().setFromObject(keep);
    expect(Math.min(box.min.x, box.min.z)).toBeGreaterThanOrEqual(-EPSILON);
    expect(Math.max(box.max.x, box.max.z)).toBeLessThanOrEqual(4 + EPSILON);
  });

  it('keeps a fully improved, upgraded Keep in its footprint and within 10500 triangles', () => {
    const keep = new BuildingMeshFactory().create(ObjectKind.Keep, undefined, {}, undefined, 1, 3);
    expect(triangleCount(keep)).toBeLessThanOrEqual(10500);
    const box = new THREE.Box3().setFromObject(keep);
    expect(Math.min(box.min.x, box.min.z)).toBeGreaterThanOrEqual(-EPSILON);
    expect(Math.max(box.max.x, box.max.z)).toBeLessThanOrEqual(4 + EPSILON);
  });

  it('keeps a fully improved Gothic keep in its footprint, above every other keep, within 14000 triangles', () => {
    const factory = new BuildingMeshFactory();
    const keep = factory.create(ObjectKind.Keep, undefined, {}, undefined, 2, 3);
    expect(triangleCount(keep)).toBeLessThanOrEqual(14000);
    const box = new THREE.Box3().setFromObject(keep);
    expect(Math.min(box.min.x, box.min.z)).toBeGreaterThanOrEqual(-EPSILON);
    expect(Math.max(box.max.x, box.max.z)).toBeLessThanOrEqual(4 + EPSILON);
    expect(box.max.y).toBeGreaterThan(new THREE.Box3().setFromObject(factory.create(ObjectKind.Keep, undefined, {}, undefined, 1, 3)).max.y + 1);
  });

  it('leaves the terraces and the great tower of the Gothic keep clear at the height soldiers stand', () => {
    const keep = new BuildingMeshFactory().create(ObjectKind.Keep, undefined, {}, undefined, 2, 3);
    keep.updateMatrixWorld();
    for (const [dx, dy] of [[0, 0], [0, 3], [3, 0]]) {
      const roof = keepRoofAt(dx, dy, 2);
      for (const x of [roof.x0, (roof.x0 + roof.x1) / 2, roof.x1]) {
        for (const z of [roof.z0, (roof.z0 + roof.z1) / 2, roof.z1]) {
          const hit = new THREE.Raycaster(new THREE.Vector3(x, 9, z), new THREE.Vector3(0, -1, 0)).intersectObject(keep)[0];
          expect(Math.abs(hit.point.y - roof.height), `${x}, ${z}`).toBeLessThan(0.06);
        }
      }
    }
  });

  it('leaves both roof walks of the Keep clear at the height soldiers stand', () => {
    for (const [upgraded, level] of [[0, 0], [1, 0], [0, 3], [1, 3]] as const) {
      const keep = new BuildingMeshFactory().create(ObjectKind.Keep, undefined, {}, undefined, upgraded, level);
      keep.updateMatrixWorld();
      for (const [dx, dy] of [[0, 0], [3, 3]]) {
        const roof = keepRoofAt(dx, dy, upgraded);
        for (const x of [roof.x0, (roof.x0 + roof.x1) / 2, roof.x1]) {
          for (const z of [roof.z0, (roof.z0 + roof.z1) / 2, roof.z1]) {
            if (upgraded && dx === 3 && x < 1.8 && z < 1.8) continue; // under the corner tower
            const hit = new THREE.Raycaster(new THREE.Vector3(x, 9, z), new THREE.Vector3(0, -1, 0)).intersectObject(keep)[0];
            expect(Math.abs(hit.point.y - roof.height), `${x}, ${z}`).toBeLessThan(0.06);
          }
        }
      }
    }
  });

  for (const [kind, floor] of DETAIL_FLOOR) {
    it(`gives the ${EN.names.objects[kind]} at least ${floor} triangles of detail`, () => {
      expect(triangleCount(new BuildingMeshFactory().create(kind))).toBeGreaterThanOrEqual(floor);
    });
  }


  it('keeps a Gate passage open high up, under the arch, both ways', () => {
    const factory = new BuildingMeshFactory();
    const eastWest = factory.create(ObjectKind.Gate, 'east');
    const northSouth = factory.create(ObjectKind.Gate, 'north');
    expect(hits(eastWest, new THREE.Vector3(-1, 0.8, 0.5), new THREE.Vector3(1, 0, 0))).toBe(false);
    expect(hits(northSouth, new THREE.Vector3(0.5, 0.8, -1), new THREE.Vector3(0, 0, 1))).toBe(false);
  });

  it('keeps both lanes of a Great gate open to a rider, both ways, and its sides closed', () => {
    const factory = new BuildingMeshFactory();
    const [eastWest, northSouth] = [factory.create(ObjectKind.GreatGate, 'east'), factory.create(ObjectKind.GreatGate, 'north')];
    for (const lane of [0.5, 1.5]) {
      expect(hits(eastWest, new THREE.Vector3(-1, 0.9, lane), new THREE.Vector3(1, 0, 0))).toBe(false);
      expect(hits(northSouth, new THREE.Vector3(lane, 0.9, -1), new THREE.Vector3(0, 0, 1))).toBe(false);
    }
    expect(hits(eastWest, new THREE.Vector3(1, 0.5, -1), new THREE.Vector3(0, 0, 1))).toBe(true);
  });

  it('keeps the Wheat farm field clear at its soil top for the crop', () => {
    const mesh = new BuildingMeshFactory().create(ObjectKind.WheatFarm);
    mesh.updateMatrixWorld();
    for (const [x, z] of [[2.5, 2], [0.6, 2.2], [2.6, 0.6], [3.4, 3.4]]) {
      const hit = new THREE.Raycaster(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0)).intersectObject(mesh)[0];
      expect(hit.point.y, `${x}, ${z}`).toBeCloseTo(WheatFarmShape.soilTop);
    }
  });
});
