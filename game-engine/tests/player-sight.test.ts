import { describe, expect, it } from 'vitest';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';
import { PlayerSight } from '../src/sim/player-sight';
import { SIGHT_CONFIG } from '../src/sim/sight-config';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import { combatWorld } from './combat-world';
import { matchWorld, playingWorld, warWorld } from './match-world';

/** Ticks `world` `n` times, looking around after each as the game does. */
function play(world: World, sight: PlayerSight, n: number): void {
  for (let i = 0; i < n; i++) {
    world.tick();
    sight.refresh(world);
  }
}

const RESTING = SIGHT_CONFIG.lingerTicks + SIGHT_CONFIG.refreshTicks;

describe('PlayerSight', () => {
  it('starts with the home area in sight and everything else unexplored', () => {
    const sight = new PlayerSight(matchWorld());
    expect(sight.sees(30, 30)).toBe(true);
    expect(sight.sees(30, 53)).toBe(true);
    expect(sight.explored(30, 58)).toBe(false);
    expect(sight.explored(100, 100)).toBe(false);
  });

  it('sees as far as the Keep looks after the opening, and no farther', () => {
    const world = playingWorld();
    const sight = new PlayerSight(world);
    play(world, sight, RESTING);
    const { width, height } = OBJECT_KINDS[ObjectKind.Keep];
    const [x, y] = [22 + Math.floor(width / 2), 22 + Math.floor(height / 2)];
    const reach = SIGHT_CONFIG.buildings[ObjectKind.Keep]!;
    expect(sight.sees(x + reach, y)).toBe(true);
    expect(sight.explored(x + reach + 1, y)).toBe(false);
  });

  it('remembers the home area, out of sight, when nothing stands there after the opening', () => {
    const world = playingWorld();
    const sight = new PlayerSight(world);
    const keep = [...world.objects()].find((object) => object.kind === ObjectKind.Keep)!;
    world.apply({ type: 'demolish', objectId: keep.id });
    play(world, sight, RESTING);
    expect(sight.sees(46, 40)).toBe(false);
    expect(sight.explored(46, 40)).toBe(true);
  });

  it('explores round a soldier, and keeps what he saw as explored once he is gone', () => {
    const world = playingWorld();
    const scout = world.spawnUnit(0, UnitKind.LightCavalry, 80, 30);
    const sight = new PlayerSight(world);
    const reach = SIGHT_CONFIG.units[UnitKind.LightCavalry]!;
    expect(sight.sees(80 + reach, 30)).toBe(true);
    expect(sight.explored(80 + reach + 1, 30)).toBe(false);
    world.apply({ type: 'orderMove', unitIds: [scout.id], tx: 80, ty: 75 });
    play(world, sight, 300);
    expect(world.unitById(scout.id)!.ty).toBeGreaterThan(60);
    expect(sight.sees(80, 14)).toBe(false);
    expect(sight.explored(80, 14)).toBe(true);
  });

  it('shows figures of others only in sight, and its own always', () => {
    const world = warWorld();
    const sight = new PlayerSight(world);
    expect(sight.seesFigure(1, 100, 100)).toBe(false);
    expect(sight.seesFigure(undefined, 100, 100)).toBe(false);
    expect(sight.seesFigure(0, 100, 100)).toBe(true);
    expect(sight.seesFigure(1, 24, 24)).toBe(true);
  });

  it("knows an enemy's building only once it was seen, and until its place is seen empty", () => {
    const world = warWorld();
    const keep = [...world.objects()].find((object) => object.owner === 1 && object.kind === ObjectKind.Keep)!;
    const sight = new PlayerSight(world);
    expect(sight.knows(keep)).toBe(false);
    const spy = world.spawnUnit(0, UnitKind.LightCavalry, keep.tx - 14, keep.ty);
    play(world, sight, 2);
    expect(sight.knows(keep)).toBe(true);
    world.apply({ type: 'orderMove', unitIds: [spy.id], tx: 60, ty: 60 });
    play(world, sight, 400);
    expect(sight.seesObject(keep)).toBe(false);
    expect(sight.knows(keep)).toBe(true);
    expect([...sight.buildings()]).toContainEqual(keep);
  });

  it('is off the map nowhere', () => {
    const sight = new PlayerSight(matchWorld());
    for (const [x, y] of [[-1, 5], [5, -0.5], [128, 5], [5, 128]]) expect(sight.explored(x, y)).toBe(false);
  });

  it('shows everything after a reveal, and in a world without home areas', () => {
    const world = warWorld();
    const sight = new PlayerSight(world);
    const before = sight.version;
    sight.reveal(world);
    expect(sight.version).toBeGreaterThan(before);
    expect(sight.sees(100, 100)).toBe(true);
    for (const object of world.objects()) expect(sight.knows(object)).toBe(true);
    expect(new PlayerSight(combatWorld()).sees(3, 3)).toBe(true);
  });

  it('changes nothing in the world', () => {
    const [watched, alone] = [warWorld(), warWorld()];
    const sight = new PlayerSight(watched);
    play(watched, sight, 60);
    for (let i = 0; i < 60; i++) alone.tick();
    expect(worldChecksum(watched)).toBe(worldChecksum(alone));
  });
});
