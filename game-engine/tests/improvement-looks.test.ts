// Every improvement research makes must show: on the building's model and on the soldier's figure.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BuildingMeshFactory } from '../src/render/building-mesh-factory';
import { armyGear, outfit } from '../src/render/soldier-outfits';
import { UnitLayer } from '../src/render/unit-layer';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';
import { TECHNOLOGIES, TECHNOLOGY_LIST } from '../src/sim/technology';
import { isSiege, UnitKind } from '../src/sim/unit-kind';
import { isWall } from '../src/sim/wall-kind';
import { EN } from '../src/i18n/messages';
import { combatWorld, run } from './combat-world';

const EPSILON = 1e-6;
const triangles = (mesh: THREE.Mesh): number => (mesh.geometry.index ?? mesh.geometry.getAttribute('position')).count / 3;

/** How many instances of each part `layer` shows, by the part's name. */
function shown(layer: UnitLayer): Map<string, number> {
  const parts = new Map<string, number>();
  layer.object.traverse((node) => {
    if (node instanceof THREE.InstancedMesh && node.name.startsWith('unit-') && node.count > 0) parts.set(node.name, node.count);
  });
  return parts;
}

/** The people at a siege engine of `kind` at `level`, and the triangles of the engine itself. */
function engineLook(kind: UnitKind, level: number): { crew: number; triangles: number } {
  const world = combatWorld();
  (world.spawnUnit(0, kind, 5, 5) as { level: number }).level = level;
  const layer = new UnitLayer();
  layer.update(world, 0);
  let sum = 0;
  layer.object.getObjectByName(kind === UnitKind.Catapult ? 'catapult' : 'battering-ram')!.traverse((node) => {
    if (node instanceof THREE.Mesh) sum += triangles(node);
  });
  const crew = shown(layer).get('unit-torso') ?? 0;
  layer.dispose();
  return { crew, triangles: sum };
}

describe('the look of improvements', () => {
  const factory = new BuildingMeshFactory();

  for (const id of TECHNOLOGY_LIST) {
    const { effect } = TECHNOLOGIES[id];
    const name = EN.technology.names[id];
    if (effect.type === 'building') {
      it.each(effect.kinds.map((kind) => [EN.names.objects[kind], kind] as const))(`${name} changes the %s within its footprint and budget`, (_, kind) => {
        const before = factory.create(kind, undefined, {}, undefined, 0, effect.level - 1);
        const after = factory.create(kind, undefined, {}, undefined, 0, effect.level);
        // Walls stand by the hundred, so theirs is lean, and buttresses stand out past the tile.
        const wall = isWall(kind);
        const reach = wall ? 0.2 : EPSILON;
        expect(triangles(after)).toBeGreaterThan(triangles(before) + (wall ? 50 : 100));
        expect(triangles(after)).toBeLessThanOrEqual(8000);
        const box = new THREE.Box3().setFromObject(after);
        expect(box.min.x).toBeGreaterThanOrEqual(-reach);
        expect(box.min.z).toBeGreaterThanOrEqual(-reach);
        expect(box.max.x).toBeLessThanOrEqual(OBJECT_KINDS[kind].width + reach);
        expect(box.max.z).toBeLessThanOrEqual(OBJECT_KINDS[kind].height + reach);
      });
    } else if (effect.type === 'unit') {
      it(`${name} changes the ${EN.names.units[effect.kind]}'s gear`, () => {
        if (isSiege(effect.kind)) expect(engineLook(effect.kind, effect.level)).not.toEqual(engineLook(effect.kind, effect.level - 1));
        else expect(outfit(effect.kind, effect.level)).not.toEqual(outfit(effect.kind, effect.level - 1));
      });
    } else if (effect.type === 'army') {
      it(`${name} adds to every soldier's gear`, () => {
        const gear = (level: number): number => armyGear({ toughness: 0, arms: 0, [effect.skill]: level }).length;
        expect(gear(effect.level)).toBeGreaterThan(gear(effect.level - 1));
      });
    }
  }

  it('draws a crossbowman with a crossbow and a pavise', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Crossbowman, 5, 5);
    const layer = new UnitLayer();
    layer.update(world, 0);
    const parts = shown(layer);
    expect(parts.get('unit-crossbow')).toBe(1);
    expect(parts.get('unit-pavise')).toBe(1);
    expect(parts.has('unit-bow')).toBe(false);
    layer.dispose();
  });

  it('seats light cavalry on an unarmoured horse, which wins its plume with the level', () => {
    const world = combatWorld();
    const rider = world.spawnUnit(0, UnitKind.LightCavalry, 5, 5) as { level: number; skills: unknown };
    const layer = new UnitLayer();
    layer.update(world, 0);
    const plain = shown(layer);
    for (const part of ['unit-horsebody', 'unit-lighthorsehead', 'unit-horseblanket', 'unit-lightriderlegs', 'unit-cape']) expect(plain.get(part)).toBe(1);
    for (const part of ['unit-horsecloth', 'unit-horsetack', 'unit-horsehead', 'unit-horseplume', 'unit-sash']) expect(plain.has(part)).toBe(false);
    rider.level = 1;
    rider.skills = { toughness: 2, arms: 2 };
    layer.update(world, 0);
    const veteran = shown(layer);
    for (const part of ['unit-horseplume', 'unit-paddedcollar', 'unit-steelshoulders', 'unit-whetstonepouch', 'unit-sash']) expect(veteran.get(part)).toBe(1);
    layer.dispose();
  });

  it('seats a mounted knight on a four-legged horse, and leaves both lying when it dies', () => {
    const world = combatWorld();
    const knight = world.spawnUnit(0, UnitKind.MountedKnight, 5, 5) as { hitPoints: number };
    const layer = new UnitLayer();
    run(world, 1);
    layer.update(world, 0);
    const parts = shown(layer);
    expect(parts.get('unit-horsebody')).toBe(1);
    expect([parts.get('unit-horseleg'), parts.get('unit-horsethigh'), parts.get('unit-horseshin')]).toEqual([2, 2, 4]);
    for (const part of ['unit-horsetail', 'unit-horseplume', 'unit-pennon']) expect(parts.get(part)).toBe(1);
    expect(parts.get('unit-riderlegs')).toBe(1);
    expect(parts.has('unit-leg')).toBe(false);
    knight.hitPoints = 0;
    run(world, 1);
    layer.update(world, 0);
    const fallen = shown(layer);
    expect(fallen.get('unit-horsebody')).toBe(1);
    expect(fallen.get('unit-leg')).toBe(2);
    layer.dispose();
  });
});
