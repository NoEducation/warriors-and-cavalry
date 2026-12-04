import { describe, expect, it } from 'vitest';
import { ANIMAL_KINDS, AnimalKind } from '../src/sim/animal-kind';
import type { AnimalView } from '../src/sim/animal-view';
import { GameMap } from '../src/sim/game-map';
import { MapGenerator } from '../src/sim/map-generator';
import { TileType } from '../src/sim/tiles';
import { WildlifePlacer } from '../src/sim/wildlife-placer';
import { WILDLIFE_CONFIG } from '../src/sim/wildlife-config';
import { World } from '../src/sim/world';

const generator = new MapGenerator();

function animalsOf(world: World): AnimalView[] {
  return [...world.animals()];
}

function summary(world: World): number[][] {
  return animalsOf(world).map((m) => [m.kind, m.tx, m.ty, m.groupId]);
}

describe('WildlifePlacer', () => {
  it('equal params give equal animals', () => {
    const params = { seed: 7, width: 128, height: 128 };
    const a = summary(generator.generate(params));
    expect(a.length).toBeGreaterThan(0);
    expect(summary(generator.generate(params))).toEqual(a);
  });

  it('every animal stands on a free Grass or Sand tile', () => {
    const world = generator.generate({ seed: 7, width: 128, height: 128 });
    expect(animalsOf(world).length).toBeGreaterThan(0);
    for (const animal of world.animals()) {
      const tile = world.map.tileAt(animal.tx, animal.ty);
      expect(tile === TileType.Grass || tile === TileType.Sand).toBe(true);
      expect(world.objectAt(animal.tx, animal.ty)).toBeUndefined();
    }
  });

  it('herds and packs both appear on a 256 map, centres spaced at least groupSpacing apart', () => {
    const world = generator.generate({ seed: 3, width: 256, height: 256 });
    const leaders = animalsOf(world).filter((m) => m.groupId === m.id);
    expect(leaders.some((m) => m.kind === AnimalKind.Deer)).toBe(true);
    expect(leaders.some((m) => m.kind === AnimalKind.Wolf)).toBe(true);
    for (let i = 0; i < leaders.length; i++) {
      for (let j = i + 1; j < leaders.length; j++) {
        const d = Math.max(Math.abs(leaders[i].tx - leaders[j].tx), Math.abs(leaders[i].ty - leaders[j].ty));
        expect(d).toBeGreaterThanOrEqual(WILDLIFE_CONFIG.groupSpacing);
      }
    }
  });

  it('group sizes are within the kind range and the leader has the lowest id of its group', () => {
    const world = generator.generate({ seed: 3, width: 256, height: 256 });
    const groups = new Map<number, AnimalView[]>();
    for (const animal of world.animals()) groups.set(animal.groupId, [...(groups.get(animal.groupId) ?? []), animal]);
    expect(groups.size).toBeGreaterThan(1);
    for (const [leaderId, members] of groups) {
      const info = ANIMAL_KINDS[members[0].kind];
      expect(members.length).toBeLessThanOrEqual(info.maxGroup);
      expect(Math.min(...members.map((m) => m.id))).toBe(leaderId);
    }
  });

  it('a map without enough grass gets no animals and does not throw', () => {
    const size = 16;
    const tiles = new Uint8Array(size * size).fill(TileType.Sand);
    const world = new World(new GameMap(size, size, 1, new Float32Array((size + 1) * (size + 1)), tiles));
    expect(() => new WildlifePlacer().place(world)).not.toThrow();
    expect(animalsOf(world)).toHaveLength(0);
  });

  it('buildWorld(generateLayout(p)) has the same animals as generate(p)', () => {
    const params = { seed: 11, width: 128, height: 128 };
    const a = summary(generator.buildWorld(generator.generateLayout(params)));
    expect(a.length).toBeGreaterThan(0);
    expect(a).toEqual(summary(generator.generate(params)));
  });
});
