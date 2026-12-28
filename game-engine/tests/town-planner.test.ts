import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { CastlePlan } from '../src/ai/castle-ground';
import { castleRally } from '../src/ai/castle-rally';
import { keepsHomeOpen } from '../src/ai/home-access';
import type { OuterWard } from '../src/ai/outer-ward';
import { planTown } from '../src/ai/plan-town';
import { clearPlots } from '../src/ai/plot-clearing';
import { PlotOffers } from '../src/ai/plot-offers';
import { rallyPoint } from '../src/ai/rally-point';
import { readRealm } from '../src/ai/realm-snapshot';
import type { TownPlan } from '../src/ai/town-plan';
import { hutDistance } from '../src/ai/tree-gaps';
import { WallRing } from '../src/ai/wall-ring';
import { WardPlanner } from '../src/ai/ward-planner';
import { ObjectKind } from '../src/sim/object-kind';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { warWorld } from './match-world';

/** Slot 1's castle as the computer of `level` plans it: Hard with an outer ward, the others with a wide ring. */
function castle(world: World, level: 'easy' | 'medium' | 'hard', trees: readonly { tx: number; ty: number }[] = []): CastlePlan {
  const snapshot = readRealm(world, 1);
  const ring = WallRing.around(world, snapshot, level === 'hard' ? AI_CONFIG.wallMargins : AI_CONFIG.townMargins)!;
  const ward: OuterWard | null = level === 'hard' ? new WardPlanner(world, snapshot, ring).plan() : null;
  return new CastlePlan(ring, ward, planTown(world, snapshot, ring, ward, AI_CONFIG.levels[level].town, trees));
}

/** The kinds of `town`'s plots, ascending. */
function kinds(town: TownPlan): ObjectKind[] {
  return town.plots.map(({ kind }) => kind).sort((a, b) => a - b);
}

describe('TownPlanner', () => {
  for (const level of ['easy', 'medium', 'hard'] as const) {
    it(`finds plots inside the walls for what a ${level} computer wants, none on another or on a wall`, () => {
      const world = warWorld();
      const plan = castle(world, level);
      const homes = (all: readonly ObjectKind[]): number => all.filter((kind) => kind === ObjectKind.Hovel).length;
      const works = (all: readonly ObjectKind[]): ObjectKind[] => all.filter((kind) => kind !== ObjectKind.Hovel);
      expect(works(kinds(plan.town))).toEqual(works([...AI_CONFIG.levels[level].town].sort((a, b) => a - b)));
      expect(homes(kinds(plan.town))).toBeGreaterThanOrEqual(Math.min(4, homes(AI_CONFIG.levels[level].town)));
      const box = plan.ward?.box ?? plan.ring;
      const taken = new Set<string>();
      for (const { kind, ground } of plan.town.plots) {
        expect(world.canPlace(kind, ground.tx, ground.ty, 1).ok).toBe(true);
        for (const { tx, ty } of ground.tiles()) {
          expect(tx > box.x0 && tx < box.x1 && ty > box.y0 && ty < box.y1).toBe(true);
          expect(plan.holds(tx, ty)).toBe(false);
          expect(taken.has(`${tx},${ty}`)).toBe(false);
          taken.add(`${tx},${ty}`);
        }
      }
    });

    it(`leaves every door and Gate of a ${level} castle reachable with walls and town complete`, () => {
      const world = warWorld();
      const plan = castle(world, level);
      const grounds = plan.town.plots.map(({ ground }) => ground);
      expect(keepsHomeOpen(world, readRealm(world, 1), grounds.slice(1), grounds[0]!, plan)).toBe(true);
    });
  }

  it('keeps a plot for a Woodcutter hut in reach of each tree on the inner wall', () => {
    const world = warWorld();
    const { ring } = castle(world, 'hard');
    const tree = { tx: ring.x0 + 3, ty: ring.y1 };
    world.spawn(ObjectKind.Tree, tree.tx, tree.ty);
    const huts = castle(world, 'hard', [tree]).town.plots.filter(({ kind }) => kind === ObjectKind.WoodcutterHut);
    expect(huts).toHaveLength(1);
    expect(hutDistance(huts[0]!.ground.tx, huts[0]!.ground.ty, tree)).toBeLessThanOrEqual(AI_CONFIG.clearingHutReach);
  });

  it('keeps every other building off the castle, but lets a mine stand where nothing is planned', () => {
    const plan = castle(warWorld(), 'hard');
    const box = plan.ward!.box;
    let spare = 0;
    for (let ty = box.y0; ty <= box.y1; ty++) {
      for (let tx = box.x0; tx <= box.x1; tx++) {
        expect(plan.keepsClear(tx, ty)).toBe(true);
        if (plan.town.takes(tx, ty) || plan.holds(tx, ty)) expect(plan.keepsClear(tx, ty, true)).toBe(true);
        else if (!plan.keepsClear(tx, ty, true)) spare++;
      }
    }
    expect(spare).toBeGreaterThan(0);
  });
});

describe('castleRally', () => {
  it('gathers the army outside the walls, whose town it would be in the way of', () => {
    const world = warWorld();
    const snapshot = readRealm(world, 1);
    expect(castleRally(world, snapshot, null)).toEqual(rallyPoint(world, snapshot));
    for (const plan of [castle(world, 'medium'), castle(world, 'hard')]) expect(castleRally(world, snapshot, plan)).toEqual(plan.outside);
  });
});

describe('PlotOffers', () => {
  it('offers each free plot once a think, waits while one is turned down, and gives way after plotWaitTicks', () => {
    const world = warWorld();
    const { town } = castle(world, 'easy');
    const offers = new PlotOffers(1);
    const barracks = town.plots.find(({ kind }) => kind === ObjectKind.Barracks)!;
    for (const expected of ['waiting', null]) {
      offers.newThink();
      expect(offers.next(world, town, ObjectKind.Barracks)).toBe(barracks);
      expect(offers.next(world, town, ObjectKind.Barracks)).toBe(expected);
      for (let i = 0; i < AI_CONFIG.plotWaitTicks; i++) world.tick();
    }
  });

  it('waits while an enemy stands by the plot, and has none left once it is built on', () => {
    const world = warWorld();
    const { town } = castle(world, 'easy');
    const { ground } = town.plots.find(({ kind }) => kind === ObjectKind.Barracks)!;
    const enemy = world.spawnUnit(0, UnitKind.Spearman, ground.tx, ground.ty);
    expect(new PlotOffers(1).next(world, town, ObjectKind.Barracks)).toBe('waiting');
    world['army']['byId'].delete(enemy.id);
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Barracks, tx: ground.tx, ty: ground.ty }, 1)).toMatchObject({ ok: true });
    expect(new PlotOffers(1).next(world, town, ObjectKind.Barracks)).toBeNull();
  });
});

describe('clearPlots', () => {
  it('sends only the idle, free soldiers on an offered plot out through the front Gate', () => {
    const world = warWorld();
    const plan = castle(world, 'easy');
    const plot = plan.town.plots[0]!;
    const { tx, ty } = plot.ground;
    const [idle, posted] = [world.spawnUnit(1, UnitKind.Spearman, tx, ty), world.spawnUnit(1, UnitKind.Archer, tx + 1, ty)];
    world.spawnUnit(1, UnitKind.Spearman, plan.outside.tx, plan.outside.ty);
    const snapshot = readRealm(world, 1);
    expect(clearPlots(snapshot, plan, new Set([plot]), new Set([posted.id]))).toEqual([{ type: 'orderMove', unitIds: [idle.id], ...plan.outside }]);
    expect(clearPlots(snapshot, plan, new Set(), new Set())).toEqual([]);
    expect(plan.ring.corridor.y0).toBe(plan.outside.ty); // the Gate faces north here
  });
});
