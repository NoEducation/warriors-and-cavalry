import { describe, expect, it } from 'vitest';
import { strengthOf, unitStrength } from '../src/ai/strength';
import { UnitKind } from '../src/sim/unit-kind';
import { warWorld } from './match-world';

describe('strength', () => {
  it('rates a fresh Spearman 60 and a fresh Archer 14', () => {
    const world = warWorld();
    const spear = world.spawnUnit(0, UnitKind.Spearman, 30, 30);
    const archer = world.spawnUnit(0, UnitKind.Archer, 31, 30);
    expect(unitStrength(spear)).toBe(60);
    expect(unitStrength(archer)).toBe(14);
    expect(strengthOf([spear, archer])).toBe(74);
  });

  it('counts a strike for what it does to the foes on average', () => {
    const world = warWorld();
    const spear = world.spawnUnit(0, UnitKind.Spearman, 30, 30);
    const rider = world.spawnUnit(1, UnitKind.LightCavalry, 40, 30);
    const knight = world.spawnUnit(1, UnitKind.Knight, 41, 30);
    expect(strengthOf([spear], [rider])).toBe(120);
    expect(strengthOf([spear], [knight])).toBe(30);
    expect(strengthOf([spear], [rider, knight])).toBe(75);
  });

  it('is 0 for no units', () => {
    expect(strengthOf([])).toBe(0);
  });
});
