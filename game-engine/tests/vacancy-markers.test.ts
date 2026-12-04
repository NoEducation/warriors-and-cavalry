import { describe, expect, it } from 'vitest';
import { VacancyMarkers } from '../src/render/vacancy-markers';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';

const SIZE = 32;

function flatWorld(): World {
  const tiles = new Uint8Array(SIZE * SIZE).fill(TileType.Grass);
  return new World(new GameMap(SIZE, SIZE, 1, new Float32Array((SIZE + 1) * (SIZE + 1)), tiles));
}

describe('VacancyMarkers', () => {
  it('marks a production building with no worker and nothing else', () => {
    const world = flatWorld();
    world.spawn(ObjectKind.WoodcutterHut, 4, 12);
    world.spawn(ObjectKind.Stockpile, 12, 12);
    const markers = new VacancyMarkers();
    markers.update(world, 0);
    expect(world.productionState([...world.objects()][0].id)?.status).toBe('noWorker');
    expect(markers.markedCount).toBe(1);
    expect(markers.object.children[0].visible).toBe(true);
    markers.dispose();
  });

  it('drops the marker once a worker has the job', () => {
    const world = flatWorld();
    world.spawn(ObjectKind.Keep, 2, 2);
    const hut = world.spawn(ObjectKind.WoodcutterHut, 4, 12);
    const markers = new VacancyMarkers();
    for (let i = 0; i < 200 && world.productionState(hut.id)?.status === 'noWorker'; i++) world.tick();
    markers.update(world, 0);
    expect(world.productionState(hut.id)?.status).not.toBe('noWorker');
    expect(markers.markedCount).toBe(0);
    expect(markers.object.children[0].visible).toBe(false);
    markers.dispose();
  });
});
