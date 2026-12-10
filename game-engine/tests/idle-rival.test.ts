import { describe, expect, it } from 'vitest';
import { IdleRival } from '../src/game/idle-rival';
import { WorldAssembler } from '../src/game/world-assembler';
import { WorldGenJob } from '../src/game/world-gen-job';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { ObjectKind } from '../src/sim/object-kind';
import { run } from './combat-world';
import { matchWorld, playingWorld, warSetup } from './match-world';

describe('IdleRival', () => {
  it("builds every other slot's keep, granary and stockpile in its home area, ending its opening", () => {
    const world = matchWorld(warSetup());
    new IdleRival().build(world, new LocalInbox());
    expect(world.openingOf(1)?.phase).toBe('playing');
    expect(world.openingOf(0)?.phase).toBe('opening');
    const kinds = [...world.objects()].filter((o) => o.owner === 1).map((o) => o.kind);
    expect(kinds).toEqual([ObjectKind.Keep, ObjectKind.Granary, ObjectKind.Stockpile]);
  });

  it('keeps a computer match going past the opening on a generated map', () => {
    const result = new WorldGenJob().run({ seed: 1, width: 512, height: 512 }, () => {});
    const { world } = new WorldAssembler().assemble(result, 100, 'computer');
    expect(world.isWar).toBe(true);
    new IdleRival().build(world, new LocalInbox());
    expect(world.openingOf(1)?.phase).toBe('playing');
    run(world, 110);
    expect(world.outcome.out).toEqual([0]); // slot 0 never built: only it is out
  }, 30_000); // a whole 512 × 512 map: slow when the suite runs in parallel

  it('does nothing outside a war match', () => {
    const world = playingWorld();
    const before = [...world.objects()].length;
    new IdleRival().build(world, new LocalInbox());
    expect([...world.objects()].length).toBe(before);
  });
});
