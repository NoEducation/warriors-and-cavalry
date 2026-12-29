import { describe, expect, it } from 'vitest';
import { AUDIO_CONFIG } from '../src/audio/audio-config';
import { SoundCue } from '../src/audio/sound-cue';
import { SoundCues } from '../src/audio/sound-cues';
import type { SoundEvent } from '../src/audio/sound-event';
import { WorkerSounds } from '../src/audio/worker-sounds';
import { ArrowFlights } from '../src/render/arrow-flights';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { combatWorld, place, run, runUntil } from './combat-world';

const cuesOf = (events: readonly SoundEvent[]): string[] => events.map((e) => e.cue);

/** Ticks one at a time, updating `cues` after each, and returns every event heard. */
function listen(world: World, cues: SoundCues, ticks: number): SoundEvent[] {
  const heard: SoundEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    world.tick();
    heard.push(...cues.update(world));
  }
  return heard;
}

describe('SoundCues', () => {
  it.each([[4, 6], [12, 10]])('matches one release and impact to the visible flight over %i tiles', (distance, lands) => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Archer, 5, 5);
    world.spawnUnit(1, UnitKind.Spearman, 5 + distance, 5);
    const cues = new SoundCues();
    const arrows = new ArrowFlights();
    cues.update(world);
    for (let tick = 1; tick <= lands + 1; tick++) {
      world.tick();
      arrows.update(world, 0);
      const events = cues.update(world).filter((e) => e.cue === SoundCue.BowLoose || e.cue === SoundCue.ArrowHit);
      expect(cuesOf(events)).toEqual(tick === 3 ? [SoundCue.BowLoose] : tick === lands ? [SoundCue.ArrowHit] : []);
      expect(arrows.inFlight).toBe(tick >= 3 && tick < lands ? 1 : 0);
      if (tick === lands) expect(events[0]).toMatchObject({ at: { x: 5.5 + distance, z: 5.5 }, delaySeconds: 0 });
      expect(cues.update(world)).toEqual([]);
    }
    arrows.dispose();
  });

  it('does not carry a pending arrow into the next world', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Archer, 5, 5);
    world.spawnUnit(1, UnitKind.Spearman, 9, 5);
    const cues = new SoundCues();
    cues.update(world);
    listen(world, cues, 3);
    const next = combatWorld();
    cues.update(next);
    expect(listen(next, cues, 10)).toEqual([]);
  });

  it('reports a spearHit at the target of a Spearman strike', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Spearman, 5, 5);
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 6, 5);
    const cues = new SoundCues();
    cues.update(world);
    const heard = listen(world, cues, 40);
    const hit = heard.find((e) => e.cue === SoundCue.SpearHit);
    expect(hit?.at).not.toBeNull();
    expect(hit?.delaySeconds).toBe(0);
  });

  it('reports a death once for a unit that is gone', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Spearman, 5, 5);
    for (let i = 0; i < 4; i++) world.spawnUnit(RAIDERS, UnitKind.Spearman, 6, 4 + i);
    const cues = new SoundCues();
    cues.update(world);
    const heard = listen(world, cues, 300);
    const deaths = heard.filter((e) => e.cue === SoundCue.Death);
    expect(deaths.length).toBeGreaterThanOrEqual(1);
    expect(deaths.length).toBeLessThanOrEqual(5);
  });

  it('reports an axe when a chopping woodcutter\'s tool lands, and not between strikes', () => {
    const world = combatWorld();
    place(world, ObjectKind.Keep, 2, 2);
    world.spawn(ObjectKind.Tree, 24, 7);
    place(world, ObjectKind.WoodcutterHut, 20, 6);
    runUntil(world, () => [...world.peasants()].some((p) => p.state === 'chopping'), 2000);
    const cues = new SoundCues();
    cues.update(world);
    const axes: number[] = [];
    for (let i = 0; i < 30; i++) {
      world.tick();
      if (cues.update(world).some((e) => e.cue === SoundCue.Axe)) axes.push(world.tickCount);
    }
    // One work period is 1 s (10 ticks): about three knocks in 30 ticks, never on neighbouring ticks.
    expect(axes.length).toBeGreaterThanOrEqual(2);
    expect(axes.length).toBeLessThanOrEqual(4);
    for (let i = 1; i < axes.length; i++) expect(axes[i] - axes[i - 1]).toBeGreaterThan(5);
  });

  it('gives a smith the hammer and a quarryman the pick', () => {
    const cuesAt = (kind: ObjectKind): Set<string> => {
      const worker = { id: 1, tx: 5, ty: 5, state: 'working', waitTicks: 0, load: null, workplaceId: 7 };
      const world = { peasants: () => [worker], objectById: () => ({ kind }) } as unknown as World;
      const out: SoundEvent[] = [];
      new WorkerSounds().collect(world, 0, 3, out);
      return new Set(out.map((event) => event.cue));
    };
    expect(cuesAt(ObjectKind.Blacksmith)).toEqual(new Set([SoundCue.Hammer]));
    expect(cuesAt(ObjectKind.Armourer)).toEqual(new Set([SoundCue.Hammer]));
    expect(cuesAt(ObjectKind.Quarry)).toEqual(new Set([SoundCue.Pick]));
  });

  it('reports treeFall when a tree is felled', () => {
    const world = combatWorld();
    place(world, ObjectKind.Keep, 2, 2);
    world.spawn(ObjectKind.Tree, 24, 7);
    place(world, ObjectKind.WoodcutterHut, 20, 6);
    const cues = new SoundCues();
    cues.update(world);
    const heard: SoundEvent[] = [];
    for (let n = 0; world.objectAt(24, 7)?.kind !== ObjectKind.Stump && n < 8000; n++) {
      world.tick();
      heard.push(...cues.update(world));
    }
    const falls = heard.filter((e) => e.cue === SoundCue.TreeFall);
    expect(falls).toHaveLength(1);
    expect(falls[0].at).toEqual({ x: 24.5, z: 7.5 });
  });

  it('reports buildingPlaced for a Hovel and wallPlaced for a wall', () => {
    const world = combatWorld();
    place(world, ObjectKind.Keep, 2, 2);
    const cues = new SoundCues();
    cues.update(world);
    place(world, ObjectKind.Hovel, 12, 12);
    expect(cuesOf(cues.update(world))).toEqual([SoundCue.BuildingPlaced]);
    world.apply({ type: 'placeWallLine', kind: ObjectKind.LowWall, fromTx: 20, fromTy: 4, toTx: 20, toTy: 6 });
    const walls = cuesOf(cues.update(world));
    expect(walls.length).toBeGreaterThan(0);
    expect(new Set(walls)).toEqual(new Set([SoundCue.WallPlaced]));
  });

  it('reports raidHorn, heard everywhere, when a new wave appears', () => {
    const world = combatWorld(160);
    place(world, ObjectKind.Keep, 78, 78);
    const cues = new SoundCues();
    cues.update(world);
    const heard: SoundEvent[] = [];
    for (let i = 0; i < 4000 && world.raids.wave === 0; i++) {
      world.tick();
      heard.push(...cues.update(world));
    }
    const horns = heard.filter((e) => e.cue === SoundCue.RaidHorn);
    expect(horns).toHaveLength(1);
    expect(horns[0].at).toBeNull();
  });

  it('resyncs silently on a new world: the old world\'s units are not reported dead', () => {
    const old = combatWorld();
    for (let i = 0; i < 5; i++) old.spawnUnit(0, UnitKind.Spearman, 5, 5 + i);
    const cues = new SoundCues();
    cues.update(old);
    expect(cues.update(combatWorld())).toEqual([]);
  });

  it('resyncs silently after a tick jump larger than staleTicks', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Archer, 5, 5);
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 9, 5);
    const cues = new SoundCues();
    cues.update(world);
    run(world, AUDIO_CONFIG.staleTicks + 10);
    expect(cues.update(world)).toEqual([]);
    expect(listen(world, cues, 60).length).toBeGreaterThan(0);
  });

  it('remembers the tick of the home side\'s last strike', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Spearman, 5, 5);
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 6, 5);
    const cues = new SoundCues();
    cues.update(world);
    expect(cues.lastHomeStrikeTick).toBe(-1);
    listen(world, cues, 40);
    expect(cues.lastHomeStrikeTick).toBeGreaterThan(0);
  });
});
