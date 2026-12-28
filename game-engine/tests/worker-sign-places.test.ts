import { describe, expect, it } from 'vitest';
import { workerSignPlaces } from '../src/game/worker-sign-places';
import { CameraRig } from '../src/render/camera-rig';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';

const SIZE = 64;
const SCREEN = { width: 1000, height: 1000 };

function setUp(): { world: World; hut: number; rig: CameraRig } {
  const tiles = new Uint8Array(SIZE * SIZE).fill(TileType.Grass);
  const world = new World(new GameMap(SIZE, SIZE, 1, new Float32Array((SIZE + 1) * (SIZE + 1)), tiles));
  const hut = world.spawn(ObjectKind.WoodcutterHut, 30, 30).id;
  return { world, hut, rig: new CameraRig(SIZE, SIZE) };
}

describe('workerSignPlaces', () => {
  it('puts a sign over a building without a worker, near the middle of a view centred on it', () => {
    const { world, hut, rig } = setUp();
    rig.focusOn(31, 31, 30);
    const [sign, ...rest] = workerSignPlaces(world, { camera: rig.camera, distance: rig.viewDistance, ...SCREEN, pointed: null });
    expect(rest).toEqual([]);
    expect(sign).toMatchObject({ buildingId: hut, words: true, wait: { reason: 'noKeep' } });
    expect(Math.abs(sign.x - 500)).toBeLessThan(30);
    expect(sign.y).toBeLessThan(500); // above the ground it stands on
    expect(sign.y).toBeGreaterThan(300);
  });

  it('leaves out buildings outside the view', () => {
    const { world, rig } = setUp();
    rig.focusOn(2, 2, 12);
    expect(workerSignPlaces(world, { camera: rig.camera, distance: rig.viewDistance, ...SCREEN, pointed: null })).toEqual([]);
  });

  it('drops the words from far away, but for the building pointed at', () => {
    const { world, rig } = setUp();
    rig.focusOn(31, 31, 150);
    const view = { camera: rig.camera, distance: rig.viewDistance, ...SCREEN };
    expect(workerSignPlaces(world, { ...view, pointed: { tx: 2, ty: 2 } })[0].words).toBe(false);
    expect(workerSignPlaces(world, { ...view, pointed: { tx: 31, ty: 31 } })[0].words).toBe(true);
  });
});
