import { describe, expect, it } from 'vitest';
import { AI_CONFIG } from '../src/ai/ai-config';
import { ComputerPlayer } from '../src/ai/computer-player';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import type { Level } from '../src/sim/level';
import { ObjectKind } from '../src/sim/object-kind';
import type { World } from '../src/sim/world';
import { worldChecksum } from '../src/sim/world-checksum';
import { aiWorld, keepReachesBorder, runWithComputers } from './ai-world';

/** The ticks at which one level first reached each milestone on the test world, or null if it never did. */
interface Milestones {
  readonly openingDone: number | null;
  readonly openingList: number | null;
  readonly army: number | null;
  readonly damage: number | null;
  /** Whether at tick 6000 the Keep had an access tile with a path out of the home area. */
  readonly openAt6000: boolean;
  readonly checksum: number;
}

/** How many buildings of `kind` slot 1 owns. */
function owned(world: World, kind: ObjectKind): number {
  return [...world.objects()].filter((o) => o.owner === 1 && o.kind === kind).length;
}

/** Whether slot 1's opening is over: its Keep, Granary and Stockpile stand and the opening timer is gone. */
function openingDone(world: World): boolean {
  return world.openingOf(1)?.phase === 'playing';
}

/** Whether slot 1 owns every building of its opening list (logged only: Medium builds a Barracks before its Quarry). */
function openingListStands(world: World, opening: readonly ObjectKind[]): boolean {
  return opening.every((kind) => owned(world, kind) >= opening.filter((k) => k === kind).length);
}

/** Whether slot 1 has a Barracks and at least 4 living soldiers. */
function armyReady(world: World): boolean {
  return owned(world, ObjectKind.Barracks) >= 1 && world.soldiersOf(1).count >= 4;
}

/** Whether any of slot 0's buildings in `ids` is hurt or gone (an idle slot 0 never builds or demolishes). */
function damaged(world: World, ids: readonly number[]): boolean {
  return ids.some((id) => {
    const hp = world.buildingHitPoints(id);
    return hp === null || hp.current < hp.max;
  });
}

/** Plays `level` as slot 1 against an idle slot 0 on `aiWorld()` for `ticks` ticks, noting each milestone's tick. */
function play(level: Level, ticks: number): Milestones {
  const profile = AI_CONFIG.levels[level];
  const world = aiWorld();
  const slotZero = [...world.objects()].filter((o) => o.owner === 0).map((o) => o.id);
  const player = new ComputerPlayer(1, profile, 7);
  const inbox = new LocalInbox();
  let opening: number | null = null;
  let list: number | null = null;
  let army: number | null = null;
  let damage: number | null = null;
  let open = false;
  for (let i = 0; i < ticks; i++) {
    runWithComputers(world, inbox, [player], 1);
    const tick = world.tickCount;
    if (opening === null && openingDone(world)) opening = tick;
    if (list === null && openingListStands(world, profile.opening)) list = tick;
    if (army === null && armyReady(world)) army = tick;
    if (damage === null && damaged(world, slotZero)) damage = tick;
    if (tick === 6000) open = keepReachesBorder(world, 1);
  }
  return { openingDone: opening, openingList: list, army, damage, openAt6000: open, checksum: worldChecksum(world) };
}

const ARMY_BY: Readonly<Record<Level, number>> = { easy: 7000, medium: 6000, hard: 6000 };

describe('every computer level on the test world against an idle slot 0', () => {
  for (const level of ['easy', 'medium', 'hard'] as const) {
    const name = `${level}: opening by 1800, a Barracks, 4 soldiers by ${ARMY_BY[level]}, hurts slot 0 in time`;
    it(`${name}, its Keep open at 6000, repeatable`, () => {
      const profile = AI_CONFIG.levels[level];
      const damageBy = profile.firstAttackTick + profile.attackDeadlineTicks + 1800;
      const ticks = Math.max(damageBy, ARMY_BY[level]);
      const first = play(level, ticks);
      console.log(`${level}: ${JSON.stringify(first)} (damage by ${damageBy})`);
      expect(first.openingDone).not.toBeNull();
      expect(first.openingDone!).toBeLessThanOrEqual(1800);
      expect(first.army).not.toBeNull();
      expect(first.army!).toBeLessThanOrEqual(ARMY_BY[level]);
      expect(first.damage).not.toBeNull();
      expect(first.damage!).toBeLessThanOrEqual(damageBy);
      expect(first.openAt6000).toBe(true);
      expect(play(level, ticks).checksum).toBe(first.checksum);
    }, 300_000);
  }
});
