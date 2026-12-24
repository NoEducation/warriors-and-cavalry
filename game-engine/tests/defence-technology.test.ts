import { describe, expect, it } from 'vitest';
import { Economy } from '../src/sim/economy';
import { autoFacing } from '../src/sim/facing';
import type { MapObject } from '../src/sim/map-object';
import { OBJECT_KINDS, ObjectKind } from '../src/sim/object-kind';
import { ownerWalkClass } from '../src/sim/owner-walk-class';
import { RESOURCE_KINDS } from '../src/sim/resource-kind';
import { hitPointsAt } from '../src/sim/structure-levels';
import { Structures } from '../src/sim/structures';
import { TECHNOLOGIES, Technology } from '../src/sim/technology';
import { WalkClass } from '../src/sim/walk-rules';
import type { World } from '../src/sim/world';
import { combatWorld, run } from './combat-world';

function fill(world: World): void {
  const economy = world.economy as Economy;
  for (const kind of RESOURCE_KINDS) economy.add(kind, economy.capacity(kind));
}

/** A world with an upgraded keep at (4, 4) and full stores. */
function realm(): World {
  const world = combatWorld(48);
  const keep = world.spawn(ObjectKind.Keep, 4, 4);
  fill(world);
  expect(world.apply({ type: 'upgradeKeep', objectId: keep.id }).ok).toBe(true);
  fill(world);
  return world;
}

function research(world: World, technology: Technology): void {
  fill(world);
  expect(world.apply({ type: 'research', technology })).toEqual({ ok: true, technology });
  run(world, TECHNOLOGIES[technology].ticks);
  fill(world);
}

describe('strengthening the castle', () => {
  it('raises the health of standing and new walls, towers and gates', () => {
    const world = realm();
    const wall = world.spawn(ObjectKind.Wall, 20, 20);
    const tower = world.spawn(ObjectKind.Tower, 24, 20);
    const gate = world.spawn(ObjectKind.Gate, 28, 20);
    research(world, Technology.ButtressedWalls);
    expect(world.buildingHitPoints(wall.id)).toEqual({ current: 225, max: 225 });
    expect(world.buildingHitPoints(world.spawn(ObjectKind.Wall, 21, 20).id)).toEqual({ current: 225, max: 225 });
    research(world, Technology.DressedWalls);
    expect(world.buildingHitPoints(wall.id)).toEqual({ current: 300, max: 300 });
    research(world, Technology.SplayedTowers);
    research(world, Technology.IronboundTowers);
    expect(world.buildingHitPoints(tower.id)).toEqual({ current: 700, max: 700 });
    research(world, Technology.IronGates);
    expect(world.buildingHitPoints(gate.id)).toEqual({ current: 320, max: 320 });
  });

  it('adds the gained health to a damaged building without mending it', () => {
    const structures = new Structures();
    const wall: MapObject = { id: 1, kind: ObjectKind.Wall, tx: 0, ty: 0, owner: 0 };
    structures.added(wall);
    structures.damage(1, 50);
    structures.improved({ ...wall, level: 1 });
    expect(structures.hitPoints(1)).toEqual({ current: 175, max: 225 });
    expect([...structures.damaged()]).toEqual([[1, 175]]);
  });

  it('never weakens a building at a higher level', () => {
    expect(hitPointsAt(ObjectKind.Tower, 9)).toBe(700);
    expect(hitPointsAt(ObjectKind.Hovel, 1)).toBe(OBJECT_KINDS[ObjectKind.Hovel].hitPoints);
  });
});

describe('the great gate', () => {
  const place = { type: 'placeBuilding', kind: ObjectKind.GreatGate, tx: 20, ty: 20 } as const;

  it('needs its technology, then stands on twice the tiles each way with more health than a gate', () => {
    const world = realm();
    expect(world.apply(place)).toEqual({ ok: false, reason: 'NotResearched' });
    research(world, Technology.IronGates);
    research(world, Technology.GreatGatehouse);
    const result = world.apply(place);
    expect(result.ok).toBe(true);
    const gate = world.objectAt(21, 21)!;
    expect(gate.kind).toBe(ObjectKind.GreatGate);
    expect(world.buildingHitPoints(gate.id)!.max).toBeGreaterThan(hitPointsAt(ObjectKind.Gate, 1));
  });

  it('opens all its tiles to its owner and none to others', () => {
    const world = combatWorld(48);
    world.spawn(ObjectKind.GreatGate, 20, 20);
    for (const [tx, ty] of [[20, 20], [21, 20], [20, 21], [21, 21]]) {
      expect(ownerWalkClass(world, 0)(tx, ty)).toBe(WalkClass.Stairs);
      expect(ownerWalkClass(world, 1)(tx, ty)).toBe(WalkClass.Blocked);
    }
  });

  it('turns to pass through the wall beside either of its rows', () => {
    const wallAt = (wx: number, wy: number) => (x: number, y: number): ObjectKind | undefined => (x === wx && y === wy ? ObjectKind.Wall : undefined);
    expect(autoFacing(ObjectKind.GreatGate, 5, 5, wallAt(7, 6))).toBe('north');
    expect(autoFacing(ObjectKind.GreatGate, 5, 5, wallAt(4, 5))).toBe('north');
    expect(autoFacing(ObjectKind.GreatGate, 5, 5, wallAt(5, 4))).toBe('east');
  });
});
