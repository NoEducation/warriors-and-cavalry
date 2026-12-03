import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CORPSE_CONFIG, UnitCorpses } from '../src/render/UnitCorpses';
import { UnitLayer } from '../src/render/UnitLayer';
import { Side, UnitKind } from '../src/sim/UnitKind';
import { combatWorld, run } from './combatWorld';

describe('UnitCorpses', () => {
  it('lays a unit that is no longer seen where it was last drawn', () => {
    const corpses = new UnitCorpses();
    corpses.begin();
    corpses.see(7, UnitKind.Archer, Side.Player, new THREE.Vector3(3, 1, 4), 0.5);
    corpses.end(10);
    expect(corpses.bodies()).toHaveLength(0);
    corpses.begin();
    corpses.end(11);
    expect(corpses.bodies()).toHaveLength(1);
    expect(corpses.bodies()[0].position.toArray()).toEqual([3, 1, 4]);
    expect(corpses.bodies()[0].deathTick).toBe(11);
  });

  it('keeps the last place seen while the unit is out of sight', () => {
    const corpses = new UnitCorpses();
    corpses.begin();
    corpses.see(7, UnitKind.Archer, Side.Player, new THREE.Vector3(3, 0, 4), 0);
    corpses.end(1);
    corpses.begin();
    corpses.see(7, UnitKind.Archer, Side.Player, null, 0);
    corpses.end(2);
    corpses.begin();
    corpses.end(3);
    expect(corpses.bodies()[0].position.toArray()).toEqual([3, 0, 4]);
  });

  it('lies still, then sinks, then is gone', () => {
    const corpses = new UnitCorpses();
    corpses.begin();
    corpses.see(1, UnitKind.Spearman, Side.Raider, new THREE.Vector3(), 0);
    corpses.end(0);
    corpses.begin();
    corpses.end(0);
    const body = corpses.bodies()[0];
    expect(corpses.sunk(body, CORPSE_CONFIG.lieTicks)).toBe(0);
    expect(corpses.sunk(body, CORPSE_CONFIG.lieTicks + CORPSE_CONFIG.sinkTicks / 2)).toBeCloseTo(CORPSE_CONFIG.sinkDepth / 2);
    corpses.begin();
    corpses.end(CORPSE_CONFIG.lieTicks + CORPSE_CONFIG.sinkTicks);
    expect(corpses.bodies()).toHaveLength(0);
  });

  it('is drawn by the unit layer after a raider dies', () => {
    const world = combatWorld();
    for (let ty = 4; ty <= 6; ty++) world.spawnUnit(Side.Player, UnitKind.Spearman, 8, ty);
    const raider = world.spawnUnit(Side.Raider, UnitKind.Spearman, 9, 5).id;
    const layer = new UnitLayer();
    const torsos = (): number => (layer.object.getObjectByName('unit-torso') as THREE.InstancedMesh).count;
    layer.update(world, 0);
    expect(torsos()).toBe(4);
    for (let n = 0; n < 600 && world.unitById(raider); n++) {
      run(world, 1);
      layer.update(world, 0);
    }
    expect(world.unitById(raider)).toBeUndefined();
    expect(torsos()).toBe(4); // the dead lie where they fell, the living stand
  });
});
