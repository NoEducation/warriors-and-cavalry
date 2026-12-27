import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import { run, runUntil } from './combat-world';
import { matchWorld, openSlot, playingWorld, warSetup, warWorld } from './match-world';

/** Slot 0's Keep, placed by `warWorld` at (22, 22). */
function keepOf(world: World, tx = 22, ty = 22): number {
  const keep = world.objectAt(tx, ty);
  if (keep?.kind !== ObjectKind.Keep) throw new Error('no keep');
  return keep.id;
}

describe('one keep each, and winning and losing', () => {
  it('a second keep is refused in a war match', () => {
    const world = warWorld();
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 32, ty: 32 })).toEqual({ ok: false, reason: 'OneKeepOnly' });
    expect(world.canPlace(ObjectKind.Keep, 32, 32)).toEqual({ ok: false, reason: 'OneKeepOnly' });
  });

  it('raiders matches also limit each player to one standing keep', () => {
    const world = playingWorld();
    const command = { type: 'placeBuilding', kind: ObjectKind.Keep, tx: 32, ty: 32 } as const;
    expect(world.apply(command)).toEqual({ ok: false, reason: 'BuildingLimit' });
    expect(world.apply({ type: 'demolish', objectId: keepOf(world) }).ok).toBe(true);
    expect(world.canPlace(command.kind, command.tx, command.ty).ok).toBe(true);
  });

  it('the Keep immediately ends its own opening', () => {
    const world = matchWorld(warSetup());
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Keep, tx: 22, ty: 22 });
    expect(world.opening?.phase).toBe('playing');
    expect(world.openingOf(1)?.phase).toBe('opening');
  });

  it('demolishing your keep after the opening puts you out', () => {
    const world = warWorld();
    expect(world.outcome).toEqual({ phase: 'playing', winners: [], out: [], beaten: [] });
    expect(world.apply({ type: 'demolish', objectId: keepOf(world) }).ok).toBe(true);
    expect(world.outcome).toEqual({ phase: 'ended', winners: [1], out: [0], beaten: [0] });
  });

  it('a keep destroyed by enemy soldiers ends the match', () => {
    const world = warWorld();
    const keep = keepOf(world);
    const ids = [18, 19, 20, 21, 22, 23].map((tx) => world.spawnUnit(1, UnitKind.Spearman, tx, 17).id);
    expect(world.apply({ type: 'orderAttack', unitIds: ids, targetObjectId: keep }, 1).ok).toBe(true);
    runUntil(world, () => world.objectById(keep) === undefined, 2000);
    expect(world.outcome).toEqual({ phase: 'ended', winners: [1], out: [0], beaten: [0] });
  });

  it('an opening that runs out puts that slot out', () => {
    const world = matchWorld(warSetup(50));
    openSlot(world, 1);
    run(world, 60);
    expect(world.outcome).toEqual({ phase: 'ended', winners: [1], out: [0], beaten: [0] });
  });

  it('both openings running out on one tick is a draw', () => {
    const world = matchWorld(warSetup(50));
    run(world, 60);
    expect(world.outcome).toEqual({ phase: 'ended', winners: [], out: [0, 1], beaten: [0, 1] });
  });

  it('after the end every command fails with GameOver', () => {
    const world = warWorld();
    world.apply({ type: 'demolish', objectId: keepOf(world) });
    const unit = world.spawnUnit(1, UnitKind.Spearman, 100, 110);
    const gameOver = { ok: false, reason: 'GameOver' };
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 104, ty: 104 }, 1)).toEqual(gameOver);
    expect(world.apply({ type: 'orderMove', unitIds: [unit.id], tx: 101, ty: 110 }, 1)).toEqual(gameOver);
    expect(world.apply({ type: 'trainUnit', barracksId: 1, unitKind: UnitKind.Spearman }, 1)).toEqual(gameOver);
    expect(world.canPlace(ObjectKind.Hovel, 104, 104, 1)).toEqual(gameOver);
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 34, ty: 34 }, 0)).toEqual(gameOver);
  });

  it('units keep moving after the end', () => {
    const world = warWorld();
    world.apply({ type: 'demolish', objectId: keepOf(world) });
    const before = world.tickCount;
    run(world, 5);
    expect(world.tickCount).toBe(before + 5);
  });

  it('raiders matches have no outcome', () => {
    const world = playingWorld();
    expect(world.isWar).toBe(false);
    expect(world.apply({ type: 'demolish', objectId: keepOf(world) }).ok).toBe(true);
    expect(world.outcome).toEqual({ phase: 'playing', winners: [], out: [], beaten: [] });
    expect(world.raids.keepFallen).toBe(false);
    expect(warWorld().isWar).toBe(true);
  });

  it('the outcome is in the checksum of a war match', () => {
    const a = warWorld();
    const b = warWorld();
    b.apply({ type: 'demolish', objectId: keepOf(b) });
    a.apply({ type: 'demolish', objectId: keepOf(a, 92, 92) }, 1);
    expect(worldChecksum(a)).not.toBe(worldChecksum(b));
    expect(worldChecksum(matchWorld(null))).toBe(1429622574);
    const raids = playingWorld();
    run(raids, 50);
    expect(worldChecksum(raids)).toBe(1967014257);
  });
});
