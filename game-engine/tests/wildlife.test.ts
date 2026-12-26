import { describe, expect, it, vi } from 'vitest';
import { AnimalGoals } from '../src/sim/animal-goals';
import { AnimalKind, ANIMAL_KINDS } from '../src/sim/animal-kind';
import type { AnimalView } from '../src/sim/animal-view';
import { ObjectKind } from '../src/sim/object-kind';
import { PathFinder } from '../src/sim/path-finder';
import { resources } from '../src/sim/resource-kind';
import { canStep, WalkClass, type WalkClassOf } from '../src/sim/walk-rules';
import { WILDLIFE_CONFIG } from '../src/sim/wildlife-config';
import type { World } from '../src/sim/world';
import { combatWorld, place, run, runUntil } from './combat-world';

const DEER = ANIMAL_KINDS[AnimalKind.Deer];
const PLENTY = resources(1000, 1000, 1000);

/** A 32x32 flat world with plenty of every resource for wall rings. */
function richWorld(seed = 1): World {
  return combatWorld(32, () => false, seed, PLENTY);
}

/** Chebyshev distance between two tiles. */
function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

/** Builds the closed square wall ring with corners (x0, y0) and (x1, y1). */
function wallRing(world: World, x0: number, y0: number, x1: number, y1: number): void {
  const sides: [number, number, number, number][] = [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]];
  for (const [fromTx, fromTy, toTx, toTy] of sides) {
    const result = world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx, fromTy, toTx, toTy });
    if (!result.ok) throw new Error(`wall line failed: ${result.reason}`);
  }
}

/** Whether `a` is between steps and the next step of its walk is not allowed over the classes `of` gives. */
function nextStepBlocked(a: AnimalView, of: WalkClassOf): boolean {
  if (a.stepTicks > 0 || a.pathIndex >= a.path.length) return false;
  const next = a.path[a.pathIndex];
  const diagonal = next.tx !== a.tx && next.ty !== a.ty;
  return !canStep(of(a.tx, a.ty), of(next.tx, next.ty), diagonal, of(next.tx, a.ty), of(a.tx, next.ty), a.walkMode);
}

/** 49 deer, each walled into its own 3x3 ring with only its own tile free (spawned: the store cannot pay for them). */
function walledInDeer(world: World): AnimalView[] {
  const deer: AnimalView[] = [];
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 7; x++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) if (dx !== 0 || dy !== 0) world.spawn(ObjectKind.Wall, 4 * x + 2 + dx, 4 * y + 2 + dy);
      }
      deer.push(world.spawnAnimal(AnimalKind.Deer, 4 * x + 2, 4 * y + 2));
    }
  }
  return deer;
}

/** Runs `n` ticks, calling `check` after each. */
function runChecked(world: World, n: number, check: () => void): void {
  for (let i = 0; i < n; i++) {
    world.tick();
    check();
  }
}

describe('Wildlife', () => {
  it('spawns animals with contiguous ids, listed in id order', () => {
    const world = combatWorld();
    const leader = world.spawnAnimal(AnimalKind.Deer, 5, 5);
    const follower = world.spawnAnimal(AnimalKind.Deer, 6, 5, leader.id);
    const wolf = world.spawnAnimal(AnimalKind.Wolf, 20, 20);
    expect([leader.id, follower.id, wolf.id]).toEqual([1, 2, 3]);
    expect([leader.groupId, follower.groupId, wolf.groupId]).toEqual([1, 1, 3]);
    expect([...world.animals()].map((a) => a.id)).toEqual([1, 2, 3]);
    expect(world.nextAnimalId).toBe(4);
  });

  it('a resting deer walks somewhere within its roam radius', () => {
    const world = combatWorld();
    const deer = world.spawnAnimal(AnimalKind.Deer, 16, 16);
    const goals = new AnimalGoals(world);
    runChecked(world, 400, () => undefined);
    let lastTx = deer.tx;
    let lastTy = deer.ty;
    let goalTx = deer.goalTx;
    let goalTy = deer.goalTy;
    runChecked(world, 400, () => {
      if (deer.goalTx !== goalTx || deer.goalTy !== goalTy) {
        expect(dist(deer.goalTx, deer.goalTy, lastTx, lastTy)).toBeLessThanOrEqual(DEER.roamRadius);
        goalTx = deer.goalTx;
        goalTy = deer.goalTy;
      }
      lastTx = deer.tx;
      lastTy = deer.ty;
    });
    expect(deer.tx !== 16 || deer.ty !== 16).toBe(true);
    expect(goals.walkClass(deer.tx, deer.ty)).toBe(WalkClass.Ground);
  });

  it('followers stay near their leader', () => {
    const world = combatWorld();
    const leader = world.spawnAnimal(AnimalKind.Deer, 16, 16);
    const followers = [[17, 16], [16, 17], [15, 16]].map(([tx, ty]) => world.spawnAnimal(AnimalKind.Deer, tx, ty, leader.id));
    const limit = DEER.roamRadius + WILDLIFE_CONFIG.followRadius + 2;
    for (let i = 0; i < 40; i++) {
      run(world, 50);
      for (const f of followers) expect(dist(f.tx, f.ty, leader.tx, leader.ty)).toBeLessThanOrEqual(limit);
    }
  });

  it('walks away from a new building', () => {
    const world = combatWorld();
    const deer = world.spawnAnimal(AnimalKind.Deer, 16, 16);
    place(world, ObjectKind.Hovel, 17, 17);
    const clear = (): boolean =>
      [17, 18].every((x) => [17, 18].every((y) => dist(deer.tx, deer.ty, x, y) > DEER.shyness));
    runUntil(world, clear, 200);
  });

  it('walks off a tile built over', () => {
    const world = combatWorld();
    const deer = world.spawnAnimal(AnimalKind.Deer, 16, 16);
    const goals = new AnimalGoals(world);
    run(world, 1);
    runUntil(world, () => deer.stepTicks === 0 && deer.pathIndex >= deer.path.length, 400);
    place(world, ObjectKind.LowWall, deer.tx, deer.ty);
    runUntil(world, () => goals.walkClass(deer.tx, deer.ty) === WalkClass.Ground && deer.stepTicks === 0, 100);
  });

  it('searches again when its path is built across', () => {
    const world = richWorld();
    const deer = world.spawnAnimal(AnimalKind.Deer, 16, 16);
    const goals = new AnimalGoals(world);
    runUntil(world, () => deer.path.length - deer.pathIndex >= 3, 2000);
    const next = deer.path[deer.pathIndex];
    const goal = deer.path[deer.path.length - 1];
    const across = Math.abs(goal.tx - deer.tx) >= Math.abs(goal.ty - deer.ty);
    const line = across
      ? { fromTx: next.tx, fromTy: next.ty - 3, toTx: next.tx, toTy: next.ty + 3 }
      : { fromTx: next.tx - 3, fromTy: next.ty, toTx: next.tx + 3, toTy: next.ty };
    expect(world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, ...line }).ok).toBe(true);
    const before = { tx: deer.goalTx, ty: deer.goalTy };
    let blockedFor = 0;
    let searched = false;
    runChecked(world, 300, () => {
      if (deer.failures > 0 || deer.goalTx !== before.tx || deer.goalTy !== before.ty) searched = true;
      blockedFor = nextStepBlocked(deer, goals.walkClass) ? blockedFor + 1 : 0;
      expect(blockedFor).toBeLessThanOrEqual(WILDLIFE_CONFIG.retryMaxTicks);
    });
    expect(searched).toBe(true);
  });

  it('never steps onto stairs, wall tops or gates', () => {
    const world = richWorld();
    wallRing(world, 9, 9, 18, 18);
    world.apply({ type: 'demolish', objectId: world.objectAt(13, 9)!.id });
    place(world, ObjectKind.Gate, 13, 9);
    place(world, ObjectKind.Stairs, 15, 8);
    const deer = world.spawnAnimal(AnimalKind.Deer, 13, 6);
    const forbidden = new Set<number>([ObjectKind.Wall, ObjectKind.Tower, ObjectKind.Gate, ObjectKind.Stairs]);
    const onCastle = (tx: number, ty: number): boolean => forbidden.has(world.objectAt(tx, ty)?.kind ?? 0);
    runChecked(world, 3000, () => {
      expect(onCastle(deer.tx, deer.ty)).toBe(false);
      expect(onCastle(deer.nextTx, deer.nextTy)).toBe(false);
    });
  });

  it('backs off retries when walled in', () => {
    const world = richWorld();
    const deer = walledInDeer(world);
    const failures = deer.map(() => 0);
    runChecked(world, 2000, () => {
      deer.forEach((d, i) => {
        expect(d.restTicks).toBeLessThanOrEqual(WILDLIFE_CONFIG.retryMaxTicks);
        expect(d.failures).toBeGreaterThanOrEqual(failures[i]); // every pick fails, its own tile too: no reset
        failures[i] = d.failures;
      });
    });
    for (const d of deer) {
      expect(d.failures).toBeGreaterThanOrEqual(3);
      expect([d.tx, d.ty]).toEqual([d.goalTx, d.goalTy]);
    }
  });

  it('does not search on every alarm check when it has nowhere to go next to a building', () => {
    const world = richWorld();
    const deer = walledInDeer(world);
    run(world, 300);
    for (const d of deer) expect(d.failures).toBeGreaterThan(0);
    const searches = vi.spyOn(PathFinder.prototype, 'findWith');
    run(world, 1000);
    const count = searches.mock.calls.length;
    searches.mockRestore();
    // Searching on every alarm check would be 100 searches per deer; backing off is a handful.
    expect(count).toBeLessThan(deer.length * 5);
  });

  it('backs off when its way is blocked and no new goal can be picked', () => {
    const world = richWorld();
    const deer = world.spawnAnimal(AnimalKind.Deer, 16, 16);
    runUntil(world, () => deer.stepTicks === 0 && deer.path.length - deer.pathIndex >= 3, 2000);
    const next = deer.path[deer.pathIndex];
    world.spawn(ObjectKind.Wall, next.tx, next.ty);
    const pick = vi.spyOn(AnimalGoals.prototype, 'pick').mockReturnValue(null);
    run(world, 300);
    const calls = pick.mock.calls.length;
    pick.mockRestore();
    expect(calls).toBeLessThan(20); // deciding every tick would be 300
    expect(deer.failures).toBeGreaterThan(0);
  });

  it('still grazes inside a walled meadow', () => {
    const world = richWorld();
    wallRing(world, 12, 12, 19, 19);
    const deer = world.spawnAnimal(AnimalKind.Deer, 15, 15);
    const visited = new Set<number>();
    runChecked(world, 1500, () => {
      expect(deer.tx > 12 && deer.tx < 19 && deer.ty > 12 && deer.ty < 19).toBe(true);
      visited.add(deer.ty * 32 + deer.tx);
    });
    expect(visited.size).toBeGreaterThanOrEqual(4);
  });

  it('rests between walks where every tile is near a building, instead of walking off at every alarm check', () => {
    const world = richWorld();
    // Single wall pieces every 9 tiles: every tile is within shyness of one, yet the field is open to walk.
    for (const ty of [4, 13, 22, 31]) for (const tx of [4, 13, 22, 31]) world.spawn(ObjectKind.Wall, tx, ty);
    const deer = world.spawnAnimal(AnimalKind.Deer, 16, 16);
    let resting = 0;
    let steps = 0;
    runChecked(world, 2000, () => {
      if (deer.stepTicks === 0 && deer.pathIndex >= deer.path.length && deer.restTicks > 0) resting++;
      if (deer.stepProgress === 1) steps++;
    });
    expect(deer.failures).toBe(0);
    expect(steps).toBeGreaterThan(0);
    expect(resting).toBeGreaterThanOrEqual(2000 / 3);
  });

  it('a follower cut off from its leader roams on its own', () => {
    const world = richWorld();
    wallRing(world, 5, 5, 7, 7);
    const leader = world.spawnAnimal(AnimalKind.Deer, 6, 6);
    const follower = world.spawnAnimal(AnimalKind.Deer, 20, 20, leader.id);
    let farthest = 0;
    runChecked(world, 1000, () => {
      farthest = Math.max(farthest, dist(follower.tx, follower.ty, 20, 20));
    });
    expect(farthest).toBeGreaterThan(2);
  });

  it('equal worlds stay equal', () => {
    const tilesAfter = (): number[][] => {
      const world = richWorld(7);
      const leader = world.spawnAnimal(AnimalKind.Deer, 10, 10);
      for (const [tx, ty] of [[11, 10], [10, 11], [9, 10]]) world.spawnAnimal(AnimalKind.Deer, tx, ty, leader.id);
      const wolf = world.spawnAnimal(AnimalKind.Wolf, 22, 22);
      world.spawnAnimal(AnimalKind.Wolf, 23, 22, wolf.id);
      run(world, 300);
      place(world, ObjectKind.Hovel, 14, 14);
      world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 4, fromTy: 20, toTx: 16, toTy: 20 });
      run(world, 1200);
      return [...world.animals()].map((a: AnimalView) => [a.tx, a.ty, a.nextTx, a.nextTy]);
    };
    expect(tilesAfter()).toEqual(tilesAfter());
  });
});
