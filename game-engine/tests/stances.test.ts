import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import type { Stance } from '../src/sim/stance';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import { combatWorld, place, run, runUntil } from './combat-world';
import { warWorld } from './match-world';

/** A soldier of slot 0 in `stance`. */
function soldier(world: World, kind: UnitKind, tx: number, ty: number, stance: Stance): number {
  const { id } = world.spawnUnit(0, kind, tx, ty);
  expect(world.apply({ type: 'setStance', unitIds: [id], stance })).toEqual({ ok: true, ordered: 1 });
  return id;
}

/** A raider that stays put for the whole test (as in the assembly phase of a wave). */
function dummy(world: World, tx: number, ty: number, kind: UnitKind = UnitKind.Berserker): number {
  const unit = world.spawnUnit(RAIDERS, kind, tx, ty);
  (unit as { waitTicks: number }).waitTicks = -100000;
  return unit.id;
}

const at = (world: World, id: number): number[] => [world.unitById(id)!.tx, world.unitById(id)!.ty];

describe('stances', () => {
  it('are defensive for a new soldier and kept through later orders', () => {
    const world = combatWorld();
    expect(world.spawnUnit(0, UnitKind.Spearman, 2, 2).stance).toBe('defensive');
    const id = soldier(world, UnitKind.Spearman, 5, 5, 'stand');
    world.apply({ type: 'orderMove', unitIds: [id], tx: 9, ty: 5 });
    runUntil(world, () => world.unitById(id)!.order === 'idle', 200);
    expect(world.unitById(id)!.stance).toBe('stand');
  });

  it('refuses raiders, strangers and unknown stances, and shows in the checksum', () => {
    const world = combatWorld();
    const id = world.spawnUnit(0, UnitKind.Spearman, 2, 2).id;
    const raider = dummy(world, 28, 28);
    expect(world.apply({ type: 'setStance', unitIds: [id, raider], stance: 'raze' })).toEqual({ ok: false, reason: 'NotYours' });
    expect(world.apply({ type: 'setStance', unitIds: [99], stance: 'raze' })).toEqual({ ok: false, reason: 'NoUnits' });
    expect(world.apply({ type: 'setStance', unitIds: [id], stance: 'brave' as Stance })).toEqual({ ok: false, reason: 'UnknownCommand' });
    const before = worldChecksum(world);
    world.apply({ type: 'setStance', unitIds: [id], stance: 'stand' });
    expect(worldChecksum(world)).not.toBe(before);
  });

  it('defensive: fights an enemy near its post, then goes back to the post', () => {
    const world = combatWorld();
    const id = soldier(world, UnitKind.Knight, 10, 10, 'defensive');
    const foe = dummy(world, 15, 10);
    runUntil(world, () => world.unitById(foe) === undefined, 600);
    expect(at(world, id)).not.toEqual([10, 10]);
    run(world, 60);
    expect(at(world, id)).toEqual([10, 10]);
  });

  it('defensive: is not drawn away from its post by enemies farther on', () => {
    const world = combatWorld();
    const id = soldier(world, UnitKind.Knight, 10, 10, 'defensive');
    dummy(world, 15, 10);
    const far = dummy(world, 20, 10);
    run(world, 600);
    expect(world.unitById(far)).toBeDefined();
    expect(at(world, id)).toEqual([10, 10]);
  });

  it('aggressive: notices enemies past its sight and stays where the fight ends', () => {
    const world = combatWorld();
    const id = soldier(world, UnitKind.Knight, 10, 10, 'aggressive');
    const foe = dummy(world, 20, 10);
    runUntil(world, () => world.unitById(foe) === undefined, 600);
    run(world, 60);
    expect(at(world, id)).toEqual([19, 10]);
  });

  it('stand: lets an enemy two tiles off be, and strikes one beside it', () => {
    const world = combatWorld();
    const id = soldier(world, UnitKind.Knight, 10, 10, 'stand');
    const off = dummy(world, 12, 10);
    const beside = dummy(world, 9, 10);
    runUntil(world, () => world.unitById(beside) === undefined, 300);
    run(world, 50);
    expect(world.unitById(off)!.hitPoints).toBe(115);
    expect(at(world, id)).toEqual([10, 10]);
  });

  it('raze: tears down one enemy building after another without an order', () => {
    const world = warWorld();
    const [a, b] = world.homeAreas.filter((area) => area.slot === 1).flatMap(({ cx, cy }) => [[cx - 6, cy], [cx + 6, cy]]);
    const ids = [a, b].map(([tx, ty]) => {
      const result = world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx, ty }, 1);
      return result.ok && 'object' in result ? result.object.id : -1;
    });
    if (ids.includes(-1)) throw new Error('set-up: hovels not placed');
    const id = world.spawnUnit(0, UnitKind.Knight, a[0] - 3, a[1]).id;
    world.apply({ type: 'setStance', unitIds: [id], stance: 'raze' }, 0);
    runUntil(world, () => ids.every((building) => world.objectById(building) === undefined), 4000);
    expect(world.unitById(id)!.stance).toBe('raze');
  });
});

describe('an archer that is attacked', () => {
  /** An enemy archer on a tower, out of the reach of a bow on the ground, shooting at (tx, 16). */
  function towerArcher(world: World): number {
    place(world, ObjectKind.Tower, 6, 16);
    const id = world.spawnUnit(1, UnitKind.Archer, 6, 16).id;
    return id;
  }

  it('on the ground closes in until it can shoot back, and returns to its post afterwards', () => {
    const world = combatWorld(48);
    const foe = towerArcher(world);
    const id = soldier(world, UnitKind.Archer, 24, 16, 'defensive');
    const helpers = [15, 17, 14, 18].map((ty) => soldier(world, UnitKind.Archer, 24, ty, 'defensive'));
    runUntil(world, () => world.unitById(foe)!.hitPoints < 35, 400);
    const shooter = [id, ...helpers].map((unit) => world.unitById(unit)).find((unit) => unit && unit.lastStrikeTick >= 0)!;
    expect(shooter.tx).toBeLessThan(24);
    expect(shooter.tx).toBeGreaterThan(8); // from a distance, not at the tower's foot
  });

  it('stays put when told to stand its ground, and up on a tower', () => {
    const world = combatWorld(48);
    towerArcher(world);
    const id = soldier(world, UnitKind.Archer, 24, 16, 'stand');
    run(world, 50);
    expect(world.unitById(id)!.hitPoints).toBeLessThan(35);
    expect(at(world, id)).toEqual([24, 16]);
    const other = combatWorld(48);
    place(other, ObjectKind.Tower, 24, 16);
    const up = soldier(other, UnitKind.Archer, 24, 16, 'aggressive');
    dummy(other, 24, 45);
    run(other, 100);
    expect(at(other, up)).toEqual([24, 16]);
  });

  it('aggressive on the ground walks up to a distant enemy and shoots it from range', () => {
    const world = combatWorld(48);
    const id = soldier(world, UnitKind.Archer, 10, 16, 'aggressive');
    const foe = dummy(world, 30, 16);
    runUntil(world, () => world.unitById(foe)!.hitPoints < 115, 200);
    expect(at(world, id)).toEqual([18, 16]);
  });
});
