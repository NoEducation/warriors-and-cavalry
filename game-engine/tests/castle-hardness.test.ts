import { describe, expect, it } from 'vitest';
import { COMBAT_CONFIG } from '../src/sim/combat-config';
import { ObjectKind } from '../src/sim/object-kind';
import { Structures } from '../src/sim/structures';
import { UNIT_KINDS, UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import { run, runUntil } from './combat-world';
import { warWorld } from './match-world';

/** A war world with slot 0's `kind` standing at (98, 89), and its id. */
function castlePiece(kind: ObjectKind): { world: World; id: number } {
  const world = warWorld();
  return { world, id: world.spawn(kind, 98, 89).id };
}

/** Ticks `count` slot-1 soldiers of `kind`, already standing before building `id`, need to bring it down. */
function ticksToFell(world: World, id: number, kind: UnitKind, count: number): number {
  const unitIds = Array.from({ length: count }, () => world.spawnUnit(1, kind, 98, 88).id);
  world.apply({ type: 'orderAttack', unitIds, targetObjectId: id }, 1);
  return runUntil(world, () => world.objectById(id) === undefined, 5000);
}

const PIECES = [
  ObjectKind.ThinWall, ObjectKind.LowWall, ObjectKind.Wall, ObjectKind.GreatWall,
  ObjectKind.Gate, ObjectKind.GreatGate, ObjectKind.Tower, ObjectKind.RoundTower,
] as const;

describe('soldiers against castle pieces', () => {
  it.each(PIECES)('takes one hit point off piece %i for every 40 a soldier strikes for', (kind) => {
    const { world, id } = castlePiece(kind);
    const full = world.buildingHitPoints(id)!.current;
    const { damage, strikeTicks } = UNIT_KINDS[UnitKind.Spearman];
    const spearman = world.spawnUnit(1, UnitKind.Spearman, 98, 88);
    world.apply({ type: 'orderAttack', unitIds: [spearman.id], targetObjectId: id }, 1);
    runUntil(world, () => spearman.lastStrikeTick >= 0, 100);
    run(world, 7 * strikeTicks); // eight strikes, too few ticks for a capture
    expect(world.buildingHitPoints(id)!.current).toBe(full - (8 * damage) / COMBAT_CONFIG.castleHardness);
  });

  it('ten spearmen need about a minute for a full wall', () => {
    const { world, id } = castlePiece(ObjectKind.Wall);
    const ticks = ticksToFell(world, id, UnitKind.Spearman, 10);
    expect(ticks).toBeGreaterThan(550);
    expect(ticks).toBeLessThan(700);
  });

  it('stronger soldiers still break a wall sooner', () => {
    const [a, b] = [castlePiece(ObjectKind.LowWall), castlePiece(ObjectKind.LowWall)];
    const knights = ticksToFell(a.world, a.id, UnitKind.Knight, 4);
    expect(knights).toBeLessThan(ticksToFell(b.world, b.id, UnitKind.Spearman, 4));
  });

  it.each([ObjectKind.Wall, ObjectKind.Gate])('a battering ram strikes piece %i with its full weight', (kind) => {
    const { world, id } = castlePiece(kind);
    expect(ticksToFell(world, id, UnitKind.BatteringRam, 1)).toBeLessThan(50);
  });

  it('other buildings take every soldier blow in full', () => {
    const { world, id } = castlePiece(ObjectKind.Hovel);
    expect(ticksToFell(world, id, UnitKind.Spearman, 1)).toBeLessThan(90);
  });

  it('feeds the checksum with a blow that has not yet taken a hit point', () => {
    const checksum = (struck: boolean): number => {
      const { world, id } = castlePiece(ObjectKind.Wall);
      if (struck) (world as unknown as { structures: Structures }).structures.damage(id, 10, 40);
      return worldChecksum(world);
    };
    expect(checksum(true)).not.toBe(checksum(false));
  });
});

describe('Structures with hard buildings', () => {
  const wall = { id: 1, kind: ObjectKind.LowWall, tx: 0, ty: 0, owner: 0 } as const;

  it('adds up small blows until they take a hit point', () => {
    const structures = new Structures();
    structures.added(wall);
    for (let i = 0; i < 3; i++) structures.damage(1, 10, 40);
    expect(structures.hitPoints(1)!.current).toBe(80);
    structures.damage(1, 10, 40);
    expect(structures.hitPoints(1)!.current).toBe(79);
  });

  it('forgets the blows a repair mended', () => {
    const structures = new Structures();
    structures.added(wall);
    structures.damage(1, 30, 40);
    structures.restore(1);
    structures.damage(1, 10, 40);
    expect(structures.hitPoints(1)!.current).toBe(80);
  });
});
