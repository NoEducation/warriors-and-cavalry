// The core guarantee of lockstep, without a network: two worlds of one match, played from slot 0 and slot 1, fed
// the same turns, stay identical.
import { describe, expect, it } from 'vitest';
import { WorldAssembler } from '../src/game/world-assembler';
import { WorldGenJob } from '../src/game/world-gen-job';
import type { HomeArea } from '../src/sim/home-area';
import { ObjectKind } from '../src/sim/object-kind';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import type { WorldCommand } from '../src/sim/world-command';
import { type Brain, Server, Side, play } from './lockstep-harness';
import { matchWorld, warSetup } from './match-world';

/** Where each slot builds on the flat war map: its corner, the Keep's tile. */
const BASE: Record<number, readonly [number, number]> = { 0: [22, 22], 1: [92, 92] };

/** A scripted player: an opening, a barracks and houses, soldiers every 100 ticks, then attacks on the enemy Keep. */
function warBrain(): Brain {
  let opened = false;
  let built = false;
  let lastTrain = 0;
  let lastOrder = 0;
  return (world, send) => {
    const slot = world.homeSlot;
    const [x, y] = BASE[slot];
    const at = (kind: ObjectKind, dx: number, dy: number): WorldCommand => ({ type: 'placeBuilding', kind, tx: x + dx, ty: y + dy });
    if (!opened) {
      opened = true;
      [at(ObjectKind.Keep, 0, 0), at(ObjectKind.Granary, 5, 0), at(ObjectKind.Stockpile, 0, 5)].forEach(send);
    }
    if (!built && world.tickCount >= 60) {
      built = true;
      [at(ObjectKind.Barracks, 10, 0), at(ObjectKind.Hovel, 10, 6), at(ObjectKind.Hovel, 14, 6), at(ObjectKind.WoodcutterHut, 0, 12)].forEach(send);
    }
    const barracks = [...world.objects()].find((o) => o.kind === ObjectKind.Barracks && o.owner === slot);
    if (barracks && world.tickCount - lastTrain >= 100) {
      lastTrain = world.tickCount;
      send({ type: 'trainUnit', barracksId: barracks.id, unitKind: UnitKind.Spearman });
    }
    const enemyKeep = [...world.objects()].find((o) => o.kind === ObjectKind.Keep && o.owner !== slot);
    const mine = [...world.units()].filter((u) => u.owner === slot && u.hitPoints > 0).map((u) => u.id);
    if (enemyKeep && mine.length > 0 && world.tickCount >= 1000 && world.tickCount - lastOrder >= 150) {
      lastOrder = world.tickCount;
      send({ type: 'orderAttack', unitIds: mine, targetObjectId: enemyKeep.id });
    }
  };
}

/** Both sides' checksums for every tick both reported up to `ticks`; fails when either misses a report period. */
function expectSameChecksums(server: Server, ticks: number): void {
  const [a, b] = server.sides;
  for (let tick = 20; tick <= ticks; tick += 20) {
    expect(a.reports.has(tick), `side A report at ${tick}`).toBe(true);
    expect(b.reports.get(tick), `checksums at tick ${tick}`).toBe(a.reports.get(tick));
  }
}

/** The opening commands for `area`: Keep, Granary, Stockpile each on the free tile nearest its centre in `world`. */
function openingNear(world: World, area: HomeArea): WorldCommand[] {
  const commands: WorldCommand[] = [];
  for (const kind of [ObjectKind.Keep, ObjectKind.Granary, ObjectKind.Stockpile]) {
    search: for (let r = 0; r <= area.radius; r++) {
      for (let ty = area.cy - r; ty <= area.cy + r; ty++) {
        for (let tx = area.cx - r; tx <= area.cx + r; tx++) {
          if (Math.max(Math.abs(tx - area.cx), Math.abs(ty - area.cy)) !== r) continue;
          // Each footprint is at most 5 wide: keep the three well apart so all fit.
          if (commands.some((c) => c.type === 'placeBuilding' && Math.abs(c.tx - tx) < 6 && Math.abs(c.ty - ty) < 6)) continue;
          if (!world.canPlace(kind, tx, ty, area.slot).ok) continue;
          commands.push({ type: 'placeBuilding', kind, tx, ty });
          break search;
        }
      }
    }
  }
  return commands;
}

describe('lockstep with two worlds', () => {
  it('keeps the worlds of slot 0 and slot 1 identical through a war of 3000 ticks', () => {
    const server = new Server();
    const zero = matchWorld({ ...warSetup(), homeSlot: 0 });
    const one = matchWorld({ ...warSetup(), homeSlot: 1 });
    server.sides.push(new Side(zero, server, warBrain()), new Side(one, server, warBrain()));
    let soldiers = [0, 0];
    play(server, 3000, () => {
      soldiers = [0, 1].map((slot) => Math.max(soldiers[slot], zero.soldiersOf(slot).count));
    });
    expectSameChecksums(server, 3000);
    for (const slot of [0, 1]) {
      expect([...zero.objects()].some((o) => o.kind === ObjectKind.Barracks && o.owner === slot), `barracks of ${slot}`).toBe(true);
      expect(soldiers[slot], `soldiers of ${slot}`).toBeGreaterThan(0);
    }
    const [a, b] = server.sides;
    expect(a.match.inbox.log.length).toBeGreaterThan(20);
    expect(b.match.inbox.log).toEqual(a.match.inbox.log);
  });

  it('keeps two worlds made from one seed for slots 0 and 1 identical with both openings', () => {
    const gen = new WorldGenJob().run({ seed: 3, width: 512, height: 512 }, () => {});
    expect(gen.homeAreas.length).toBeGreaterThanOrEqual(2);
    // Each world gets its own copy of the arrays: the assembler takes ownership of them.
    const assemble = (slot: number): World => new WorldAssembler().assemble(structuredClone(gen), 1800, 'computer', slot).world;
    const server = new Server();
    const brain = (): Brain => {
      let opened = false;
      return (world, send) => {
        if (opened) return;
        opened = true;
        openingNear(world, world.homeAreas[world.homeSlot]).forEach(send);
      };
    };
    const zero = assemble(0);
    const one = assemble(1);
    server.sides.push(new Side(zero, server, brain()), new Side(one, server, brain()));
    play(server, 1000);
    expectSameChecksums(server, 1000);
    for (const slot of [0, 1]) expect(zero.openingOf(slot)?.phase, `opening of ${slot}`).toBe('playing');
  }, 60_000);
});
