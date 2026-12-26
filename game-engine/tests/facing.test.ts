import { describe, expect, it } from 'vitest';
import { autoFacing, FACINGS, isFacing, isTurnable, turnFacing } from '../src/sim/facing';
import { Economy } from '../src/sim/economy';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { resources } from '../src/sim/resource-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';

function flatWorld(): World {
  const map = new GameMap(12, 12, 1, new Float32Array(13 * 13), new Uint8Array(12 * 12).fill(TileType.Grass));
  return new World(map, new Economy(resources(0, 500, 0)));
}

const kindAt = (world: World) => (x: number, y: number): ObjectKind | undefined => world.objectAt(x, y)?.kind;

describe('Facing', () => {
  it('turns clockwise and anticlockwise through north, east, south, west', () => {
    expect(turnFacing('north', 1)).toBe('east');
    expect(turnFacing('west', 1)).toBe('north');
    expect(turnFacing('north', -1)).toBe('west');
    expect(FACINGS).toEqual(['north', 'east', 'south', 'west']);
  });

  it('knows which kinds turn and which strings are facings', () => {
    expect(isTurnable(ObjectKind.Gate)).toBe(true);
    expect(isTurnable(ObjectKind.Stairs)).toBe(true);
    expect(isTurnable(ObjectKind.Tower)).toBe(true);
    expect(isTurnable(ObjectKind.Wall)).toBe(false);
    expect(isTurnable(ObjectKind.Hovel)).toBe(false);
    expect(isFacing('east')).toBe(true);
    expect(isFacing('up')).toBe(false);
    expect(isFacing(undefined)).toBe(false);
  });
});

describe('autoFacing', () => {
  it('turns a gate across a wall beside it: north with a wall west or east, else east', () => {
    const world = flatWorld();
    expect(autoFacing(ObjectKind.Gate, 5, 5, kindAt(world))).toBe('east');
    world.spawn(ObjectKind.Wall, 4, 5);
    expect(autoFacing(ObjectKind.Gate, 5, 5, kindAt(world))).toBe('north');
  });

  it('climbs stairs toward the first wall or tower in north, west, east, south order', () => {
    const world = flatWorld();
    expect(autoFacing(ObjectKind.Stairs, 5, 5, kindAt(world))).toBe('north');
    world.spawn(ObjectKind.Wall, 5, 6);
    expect(autoFacing(ObjectKind.Stairs, 5, 5, kindAt(world))).toBe('south');
    world.spawn(ObjectKind.Wall, 6, 5);
    expect(autoFacing(ObjectKind.Stairs, 5, 5, kindAt(world))).toBe('east');
  });

  it('faces a tower south', () => {
    expect(autoFacing(ObjectKind.Tower, 5, 5, kindAt(flatWorld()))).toBe('south');
  });
});

describe('placeBuilding with a facing', () => {
  it('stores the given facing on a turnable building', () => {
    const world = flatWorld();
    const result = world.apply({ type: 'placeBuilding', kind: ObjectKind.Tower, tx: 3, ty: 3, facing: 'west' });
    expect(result.ok && result.object.facing).toBe('west');
  });

  it('stores the automatic facing when none is given', () => {
    const world = flatWorld();
    world.spawn(ObjectKind.Wall, 4, 5);
    const result = world.apply({ type: 'placeBuilding', kind: ObjectKind.Gate, tx: 5, ty: 5 });
    expect(result.ok && result.object.facing).toBe('north');
  });

  it('stores no facing on a kind that does not turn', () => {
    const world = flatWorld();
    const result = world.apply({ type: 'placeBuilding', kind: ObjectKind.LowWall, tx: 3, ty: 3, facing: 'west' });
    expect(result.ok && 'facing' in result.object).toBe(false);
  });

  it('refuses a malformed facing without changing anything', () => {
    const world = flatWorld();
    const before = worldChecksum(world);
    const command = { type: 'placeBuilding', kind: ObjectKind.Tower, tx: 3, ty: 3, facing: 'up' } as never;
    expect(world.apply(command)).toEqual({ ok: false, reason: 'UnknownCommand' });
    expect(worldChecksum(world)).toBe(before);
  });

  it('feeds the facing into the world checksum', () => {
    const a = flatWorld();
    const b = flatWorld();
    a.apply({ type: 'placeBuilding', kind: ObjectKind.Tower, tx: 3, ty: 3, facing: 'west' });
    b.apply({ type: 'placeBuilding', kind: ObjectKind.Tower, tx: 3, ty: 3, facing: 'east' });
    expect(worldChecksum(a)).not.toBe(worldChecksum(b));
  });
});
