import { describe, expect, it } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import { raidLineText, soldierCountText, trainButtonText } from '../src/ui/raid-text';
import { UnitKind } from '../src/sim/unit-kind';
import { warWorld } from './match-world';

describe('raid text', () => {
  it('warns about the pincer even during the previous fight', () => {
    const line = raidLineText({ wave: 9, ticksToNextWave: 300, keepFallen: false, raidersAlive: 2 });
    expect(line?.active).toBe(true);
    expect(line?.text(EN)).toBe('Wave 10 · Two armies in 0:30');
  });

  it('counts down to the next wave in minutes and seconds', () => {
    const next = raidLineText({ wave: 0, ticksToNextWave: 1510, keepFallen: false, raidersAlive: 0 });
    expect([next?.text(EN), next?.text(PL), next?.active]).toEqual(['Raiders in 2:31', 'Najeźdźcy za 2:31', false]);
    expect(raidLineText({ wave: 2, ticksToNextWave: 95, keepFallen: false, raidersAlive: 0 })?.text(EN)).toBe('Wave 3 · Raiders in 0:10');
  });

  it('names a raid in progress, and says nothing without a Keep', () => {
    const raid = (raidersAlive: number) => raidLineText({ wave: 3, ticksToNextWave: 1700, keepFallen: false, raidersAlive });
    expect([raid(3)?.text(EN), raid(3)?.active]).toEqual(['Raid! 3 raiders', true]);
    expect(raid(1)?.text(EN)).toBe('Raid! 1 raider');
    expect([1, 3, 5, 22].map((n) => raid(n)?.text(PL))).toEqual([
      'Najazd! 1 najeźdźca',
      'Najazd! 3 najeźdźcy',
      'Najazd! 5 najeźdźców',
      'Najazd! 22 najeźdźcy',
    ]);
    expect(raidLineText({ wave: 0, ticksToNextWave: null, keepFallen: false, raidersAlive: 0 })).toBeNull();
    expect([EN.hud.keepFallen, PL.hud.keepFallen]).toEqual(['Your Keep has fallen', 'Twoja twierdza upadła']);
  });

  it('shows soldiers over room, and a training button with its cost', () => {
    expect(soldierCountText({ count: 3, room: 8 })).toBe('3/8');
    expect(trainButtonText(UnitKind.Spearman)(EN)).toBe('Spearman · 10 food, 5 wood');
    expect(trainButtonText(UnitKind.Spearman)(PL)).toBe('Włócznik · 10 żywności, 5 drewna');
    expect(trainButtonText(UnitKind.Archer)(EN)).toBe('Archer · 12 food, 10 wood');
  });

  it('no raid line in a match without raids', () => {
    expect(raidLineText(warWorld().raids)).toBeNull();
  });
});

describe('trainButtonText for the Knight', () => {
  it('names the sword and the armour it costs, in both languages', () => {
    expect(trainButtonText(UnitKind.Knight)(EN)).toBe(EN.panel.trainButton('Knight', '20 food, 1 swords, 1 armour'));
    expect(trainButtonText(UnitKind.Knight)(PL)).toBe(PL.panel.trainButton('Rycerz', '20 żywności, 1 mieczy, 1 zbroi'));
  });
});

