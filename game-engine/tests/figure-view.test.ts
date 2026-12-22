import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AnimalLayer } from '../src/render/animal-layer';
import { FIGURE_VIEW_CONFIG, FigureView } from '../src/render/figure-view';
import { PeasantGeometryFactory } from '../src/render/peasant-geometry-factory';
import { PeasantPart } from '../src/render/peasant-parts';
import { UnitLayer } from '../src/render/unit-layer';
import { AnimalKind } from '../src/sim/animal-kind';
import { UnitKind } from '../src/sim/unit-kind';
import { combatWorld } from './combat-world';

/** A camera 6 above (x, z), looking straight down on a few tiles. */
function cameraOver(x: number, z: number): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(x, 6, z);
  camera.lookAt(x, 0, z);
  return camera;
}

const part = (layer: { object: THREE.Object3D }, name: string): THREE.InstancedMesh => layer.object.getObjectByName(name) as THREE.InstancedMesh;
const corners = (mesh: THREE.InstancedMesh): number => mesh.geometry.getAttribute('position').count;

describe('FigureView', () => {
  it('sees everything until it is aimed, then only what the camera shows', () => {
    const view = new FigureView();
    const far = new THREE.Vector3(60, 0, 60);
    expect(view.sees(far)).toBe(true);
    view.aim(cameraOver(5, 5), 9);
    expect(view.sees(far)).toBe(false);
    expect(view.sees(new THREE.Vector3(5, 0, 5))).toBe(true);
  });

  it('keeps a figure whose feet are just off screen, as its spear or shadow may still show', () => {
    const view = new FigureView();
    view.aim(cameraOver(5, 5), 9);
    const edge = 6 * Math.tan((15 * Math.PI) / 180);
    expect(view.sees(new THREE.Vector3(5 + edge + 1, 0, 5))).toBe(true);
  });

  it('draws only the soldiers and animals in view, and all of them again when the camera returns', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Spearman, 2, 2);
    world.spawnUnit(0, UnitKind.Spearman, 13, 13);
    world.spawnAnimal(AnimalKind.Deer, 3, 2);
    world.spawnAnimal(AnimalKind.Deer, 13, 12);
    const view = new FigureView();
    const layers = [new UnitLayer(view), new AnimalLayer(view)];
    const count = (): number[] => {
      for (const layer of layers) layer.update(world, 0);
      return [part(layers[0], 'unit-torso').count, part(layers[0], 'figure-shadows').count, part(layers[1], 'animal-deerbody').count];
    };
    view.aim(cameraOver(2.5, 2.5), 9);
    expect(count()).toEqual([1, 1, 1]);
    view.aim(cameraOver(200, 200), 9);
    expect(count()).toEqual([0, 0, 0]);
    const high = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
    high.position.set(8, 60, 8);
    high.lookAt(8, 0, 8);
    view.aim(high, 60);
    expect(count()).toEqual([2, 2, 2]);
    for (const layer of layers) layer.dispose();
  });

  it('swaps to lighter shapes when zoomed out and back when near', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Spearman, 2, 2);
    const view = new FigureView();
    const layer = new UnitLayer(view);
    layer.update(world, 0);
    const full = corners(part(layer, 'unit-torso'));
    view.aim(cameraOver(2.5, 2.5), FIGURE_VIEW_CONFIG.detailDistance + 1);
    layer.update(world, 0);
    expect(corners(part(layer, 'unit-torso'))).toBeLessThan(full * 0.65);
    view.aim(cameraOver(2.5, 2.5), FIGURE_VIEW_CONFIG.detailDistance);
    layer.update(world, 0);
    expect(corners(part(layer, 'unit-torso'))).toBe(full);
    layer.dispose();
  });

  it('keeps the size of a part in its lighter shape', () => {
    const factory = new PeasantGeometryFactory();
    for (const id of [PeasantPart.Torso, PeasantPart.Head, PeasantPart.Leg]) {
      const [full, light] = [factory.create(id), factory.create(id, true)].map((g) => g.boundingBox!.getSize(new THREE.Vector3()));
      expect(light.distanceTo(full)).toBeLessThan(0.05);
    }
  });
});
