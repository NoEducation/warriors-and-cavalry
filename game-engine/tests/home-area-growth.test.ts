import { describe, expect, it } from 'vitest';
import type { Economy } from '../src/sim/economy';
import { HOME_AREA_CONFIG } from '../src/sim/home-area-config';
import { areaReach, KEEP_CONFIG } from '../src/sim/keep-config';
import { ObjectKind } from '../src/sim/object-kind';
import { PlayerSight } from '../src/sim/player-sight';
import { ResourceKind } from '../src/sim/resource-kind';
import { SIGHT_CONFIG } from '../src/sim/sight-config';
import { TECHNOLOGIES, Technology } from '../src/sim/technology';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import { matchSetup, matchWorld, playingWorld, warWorld } from './match-world';

const START = 24;
const { upgraded, gothic } = KEEP_CONFIG;

function fill(world: World): void {
  for (const kind of [ResourceKind.Wood, ResourceKind.Stone, ResourceKind.Food, ResourceKind.Iron]) (world.economy as Economy).add(kind, 2000);
}

/** Raises slot 0's Keep one stage. */
function upgrade(world: World): void {
  fill(world);
  expect(world.apply({ type: 'upgradeKeep', objectId: world.objectAt(22, 22)!.id })).toMatchObject({ ok: true });
}

const radii = (world: World): number[] => world.homeAreas.map((area) => area.radius);

describe('the home area', () => {
  it('grows with each upgrade of the Keep, for its owner only', () => {
    const world = warWorld();
    expect(radii(world)).toEqual([START, START]);
    upgrade(world);
    expect(radii(world)).toEqual([START + upgraded.areaGrowth, START]);
    for (const technology of [Technology.KeepWalls, Technology.GothicKeep]) {
      fill(world);
      expect(world.apply({ type: 'research', technology })).toMatchObject({ ok: true });
      for (let i = 0; i < TECHNOLOGIES[technology].ticks; i++) world.tick();
    }
    upgrade(world);
    expect(radii(world)).toEqual([START + gothic.areaGrowth, START]);
  });

  it('lets home buildings stand on the land it gains, and keeps the enemy off it', () => {
    const world = warWorld();
    const hovel = { type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 58, ty: 30 } as const;
    expect(world.canPlace(ObjectKind.WoodcutterHut, 58, 36, 1).ok).toBe(true);
    expect(world.apply(hovel)).toEqual({ ok: false, reason: 'OutsideHomeArea' });
    upgrade(world);
    expect(world.canPlace(ObjectKind.WoodcutterHut, 58, 36, 1)).toEqual({ ok: false, reason: 'InOtherHomeArea' });
    expect(world.apply(hovel)).toMatchObject({ ok: true });
  });

  it('counts in the checksum, so two players who disagree about it are noticed', () => {
    const [small, large] = [warWorld(), warWorld()];
    expect(worldChecksum(large)).toBe(worldChecksum(small));
    upgrade(large);
    expect(worldChecksum(large)).not.toBe(worldChecksum(small));
  });

  it('is explored as far as it has grown, even out of sight of the Keep, so the player can build there at once', () => {
    const setup = { ...matchSetup(), homeAreas: [{ slot: 0, cx: 64, cy: 64, radius: 48 }], players: [0], raids: true };
    const world = matchWorld(setup);
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 100, ty: 62 })).toMatchObject({ ok: true });
    const sight = new PlayerSight(world);
    const edge = 64 - 48 - upgraded.areaGrowth;
    expect(sight.explored(edge, 64)).toBe(false);
    fill(world);
    expect(world.apply({ type: 'upgradeKeep', objectId: world.objectAt(100, 62)!.id })).toMatchObject({ ok: true });
    for (let i = 0; i < SIGHT_CONFIG.refreshTicks; i++) world.tick();
    sight.refresh(world);
    expect(sight.explored(edge, 64)).toBe(true);
  });

  it('never meets a neighbour, even when both Keeps are gothic', () => {
    expect(2 * areaReach(gothic)).toBeLessThan(HOME_AREA_CONFIG.minSpacing);
  });

  it('shrinks back when the Keep is torn down, and leaves what was built', () => {
    const world = playingWorld();
    upgrade(world);
    const hovel = world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 58, ty: 30 });
    expect(hovel).toMatchObject({ ok: true });
    world.apply({ type: 'demolish', objectId: world.objectAt(22, 22)!.id });
    expect(radii(world)[0]).toBe(START);
    expect(world.objectAt(58, 30)?.kind).toBe(ObjectKind.Hovel);
  });
});
