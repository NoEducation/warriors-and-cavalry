import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../src/game/game-config';
import { raiseShowcaseCastle } from '../src/game/showcase-castle';
import { WorldAssembler } from '../src/game/world-assembler';
import { WorldGenJob } from '../src/game/world-gen-job';
import { keepStage } from '../src/sim/keep-stage';
import { ObjectKind } from '../src/sim/object-kind';
import type { World } from '../src/sim/world';

/** The start screen's world, as `MenuBackdrop` gets it. */
function showcase(): World {
  const size = GAME_CONFIG.menuMapSize;
  const result = new WorldGenJob().run({ seed: GAME_CONFIG.menuSeed, width: size, height: size }, () => {});
  return new WorldAssembler().assemble(result).world;
}

describe('raiseShowcaseCastle', () => {
  it('finds room for every piece on the start screen map', () => {
    expect(raiseShowcaseCastle(showcase(), GAME_CONFIG.menuCastle)).toEqual([]);
  });

  it('raises a gothic keep behind a closed ring of walls, with soldiers', () => {
    const world = showcase();
    const { tx, ty } = GAME_CONFIG.menuCastle;
    raiseShowcaseCastle(world, { tx, ty });
    const keep = world.objectAt(tx, ty)!;
    expect(keep.kind).toBe(ObjectKind.Keep);
    expect(keepStage(keep)).toBe(2);
    for (let dx = -10; dx <= 10; dx++) for (const y of [ty - 7, ty + 7]) expect(world.objectAt(tx + dx, y)).toBeDefined();
    for (let dy = -7; dy <= 7; dy++) for (const x of [tx - 10, tx + 10]) expect(world.objectAt(x, ty + dy)).toBeDefined();
    expect([...world.units()].length).toBeGreaterThan(20);
  });
});
