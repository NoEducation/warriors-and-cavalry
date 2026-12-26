import { describe, expect, it } from 'vitest';
import { WorldChangeQueue } from '../src/render/world-change-queue';
import type { MapObject } from '../src/sim/map-object';
import { ObjectKind } from '../src/sim/object-kind';
import { ALL_SEEN, type Sight } from '../src/sim/sight';
import { combatWorld, place } from './combat-world';

/** A sight that sees no building until `open` is set (which raises its version). */
class Blindfold implements Sight {
  public version = 1;
  private isOpen = false;
  public readonly sees = ALL_SEEN.sees;
  public readonly explored = ALL_SEEN.explored;
  public readonly seesFigure = ALL_SEEN.seesFigure;
  public readonly knows = ALL_SEEN.knows;
  public readonly seesObject = (): boolean => this.isOpen;
  public set open(open: boolean) {
    this.isOpen = open;
    this.version++;
  }
}

function heard(queue: WorldChangeQueue): string[] {
  const out: string[] = [];
  queue.drain(({ type, object }) => out.push(`${type} ${object.id}`));
  return out;
}

describe('WorldChangeQueue', () => {
  it('hands on everything at once without a fog of war', () => {
    const world = combatWorld();
    const queue = new WorldChangeQueue(world);
    const hut = place(world, ObjectKind.Hovel, 4, 4);
    expect(heard(queue)).toEqual([`added ${hut.id}`]);
    expect(heard(queue)).toEqual([]);
  });

  it('holds a building raised out of sight until its place is seen', () => {
    const world = combatWorld();
    const sight = new Blindfold();
    const queue = new WorldChangeQueue(world, sight);
    const hut = place(world, ObjectKind.Hovel, 4, 4);
    expect(heard(queue)).toEqual([]);
    sight.open = true;
    expect(heard(queue)).toEqual([`added ${hut.id}`]);
  });

  it('keeps a known building that was razed out of sight, and never tells of one that came and went', () => {
    const world = combatWorld();
    const sight = new Blindfold();
    const queue = new WorldChangeQueue(world, sight);
    sight.open = true;
    const known = place(world, ObjectKind.Hovel, 4, 4);
    heard(queue);
    sight.open = false;
    const never = place(world, ObjectKind.Hovel, 8, 8);
    heard(queue);
    for (const { id } of [known, never]) world.apply({ type: 'demolish', objectId: id });
    expect(heard(queue)).toEqual([]);
    sight.open = true;
    expect(heard(queue)).toEqual([`removed ${known.id}`]);
  });

  it('hands over what stood there from the start when it comes into sight, but trees at once', () => {
    const world = combatWorld();
    const tree = world.spawn(ObjectKind.Tree, 1, 1);
    const hut = place(world, ObjectKind.Hovel, 4, 4);
    const sight = new Blindfold();
    const queue = new WorldChangeQueue(world, sight);
    const standing: MapObject[] = [];
    queue.standing(world, (object) => standing.push(object));
    expect(standing).toEqual([tree]);
    sight.open = true;
    expect(heard(queue)).toEqual([`added ${hut.id}`]);
  });
});
