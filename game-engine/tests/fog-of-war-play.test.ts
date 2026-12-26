// What the fog of war keeps from the player beyond the picture: orders, building and the figures drawn.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BuildController } from '../src/game/build-controller';
import { senderFor } from '../src/game/command-sender';
import { SelectionController } from '../src/game/selection-controller';
import { EN } from '../src/i18n/messages';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { FarmCrops } from '../src/render/farm-crops';
import { FigureView } from '../src/render/figure-view';
import { UnitLayer } from '../src/render/unit-layer';
import { ObjectKind } from '../src/sim/object-kind';
import { PlayerSight } from '../src/sim/player-sight';
import { UnitKind } from '../src/sim/unit-kind';
import { playingWorld, warWorld } from './match-world';
import { paintFog } from '../src/ui/minimap-fog';
import { MINIMAP_MARKS } from '../src/ui/minimap-colors';

describe('playing under the fog of war', () => {
  it('orders a march, not an attack, where an unseen enemy stands', () => {
    const world = warWorld();
    const mine = world.spawnUnit(0, UnitKind.Spearman, 30, 40);
    world.spawnUnit(1, UnitKind.Spearman, 70, 70);
    const sight = new PlayerSight(world);
    const selection = new SelectionController(senderFor(new LocalInbox()), undefined, undefined, () => sight);
    selection.select(world, [mine.id], false);
    selection.orderAt(world, { tx: 70, ty: 70 });
    expect(world.unitById(mine.id)!.order).toBe('move');
    sight.reveal(world);
    selection.orderAt(world, { tx: 70, ty: 70 });
    expect(world.unitById(mine.id)!.order).toBe('attack');
  });

  it('refuses to build on land nobody has scouted, and says so', () => {
    const world = playingWorld();
    const sight = new PlayerSight(world);
    const said: string[] = [];
    const builder = new BuildController((text) => said.push(text(EN)), senderFor(new LocalInbox()), () => sight);
    builder.selectTool({ type: 'build', kind: ObjectKind.WoodcutterHut });
    const far = { tx: 64, ty: 60 };
    expect(builder.preview(world, far)?.ok).toBe(false);
    expect(builder.click(world, far)).toBeNull();
    expect(said).toEqual(['Cannot build: nobody has scouted this land yet']);
    sight.reveal(world);
    expect(builder.click(world, far)?.ok).toBe(true);
  });

  it('draws no enemy soldier out of sight, and one in sight', () => {
    const world = warWorld();
    world.spawnUnit(1, UnitKind.Spearman, 70, 70);
    const sight = new PlayerSight(world);
    const layer = new UnitLayer(new FigureView(sight));
    const drawn = (): number => {
      layer.update(world, 0);
      let most = 0;
      layer.object.traverse((part) => {
        if (part instanceof THREE.InstancedMesh) most = Math.max(most, part.count);
      });
      return most;
    };
    expect(drawn()).toBe(0);
    sight.reveal(world);
    expect(drawn()).toBeGreaterThan(0);
  });

  it("leaves an enemy's crops as last seen", () => {
    const world = warWorld();
    const farm = world.apply({ type: 'placeBuilding', kind: ObjectKind.WheatFarm, tx: 104, ty: 104 }, 1);
    expect(farm.ok).toBe(true);
    const spy = world.spawnUnit(0, UnitKind.LightCavalry, 104, 100);
    const sight = new PlayerSight(world);
    const crops = new FarmCrops(world, sight);
    crops.update(world);
    expect(crops.object.children.length).toBe(1);
    const height = crops.object.children[0].scale.y;
    world.apply({ type: 'orderMove', unitIds: [spy.id], tx: 50, ty: 50 });
    let grown = 0;
    for (let i = 0; i < 900; i++) {
      world.tick();
      sight.refresh(world);
      if (!sight.sees(105, 105)) grown = Math.max(grown, world.productionProgress((farm as { object: { id: number } }).object.id) ?? 0);
      if (sight.sees(105, 105)) crops.update(world);
    }
    const left = crops.object.children[0].scale.y;
    crops.update(world);
    expect(sight.sees(105, 105)).toBe(false);
    expect(grown).toBeGreaterThan(0);
    expect(crops.object.children[0].scale.y).toBe(left);
    expect(left).toBeGreaterThanOrEqual(height);
  });

  it('paints the minimap: chart, shade and clear ground', () => {
    const sight = { version: 1, sees: (x: number) => x < 1, explored: (x: number) => x < 2 } as unknown as PlayerSight;
    const chart = new Uint8ClampedArray([1, 1, 1, 255, 2, 2, 2, 255, 3, 3, 3, 255]);
    const out = new Uint8ClampedArray(12);
    paintFog(sight, chart, 3, out);
    expect(out[3]).toBe(0);
    expect([...out.slice(4, 8)]).toEqual([...MINIMAP_MARKS.unwatched]);
    expect([...out.slice(8)]).toEqual([3, 3, 3, 255]);
  });
});
