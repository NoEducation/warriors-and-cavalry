import { EN } from '../src/i18n/messages';
import { describe, expect, it } from 'vitest';
import { BuildController } from '../src/game/build-controller';
import { BUILD_TOOLS, type BuildTool, keyLabel } from '../src/ui/build-tool';
import { senderFor } from '../src/game/command-sender';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import { LockstepInbox } from '../src/multiplayer/lockstep-inbox';
import { LOCKSTEP_DEFAULTS } from '../src/multiplayer/lockstep-settings';
import { TurnBuffer } from '../src/multiplayer/turn-buffer';
import { Economy } from '../src/sim/economy';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { type ResourceAmounts, ResourceKind, resources } from '../src/sim/resource-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';
import { knowWalls } from './know-walls';

const SIZE = 16;
const HOVEL: BuildTool = { type: 'build', kind: ObjectKind.Hovel };
const KEEP: BuildTool = { type: 'build', kind: ObjectKind.Keep };
const QUARRY: BuildTool = { type: 'build', kind: ObjectKind.Quarry };
const DEMOLISH: BuildTool = { type: 'demolish' };
const WALL: BuildTool = { type: 'build', kind: ObjectKind.Wall };

/** A flat all-grass world; `start` gives the economy's start amounts (default: the normal ones). */
function flatWorld(start?: ResourceAmounts): World {
  const heights = new Float32Array((SIZE + 1) * (SIZE + 1));
  const tiles = new Uint8Array(SIZE * SIZE).fill(TileType.Grass);
  return knowWalls(new World(new GameMap(SIZE, SIZE, 1, heights, tiles), start ? new Economy(start) : undefined));
}

function setup(world: World = flatWorld()): { world: World; controller: BuildController; messages: string[] } {
  const messages: string[] = [];
  const controller = new BuildController((text) => messages.push(text(EN)), senderFor(new LocalInbox()));
  return { world, controller, messages };
}

describe('BUILD_TOOLS', () => {
  it('lists ten buildings on the digit keys 1-9 and 0, Great wall on H, Great gate on G, Round tower on O, Stairs on T, Barracks on B, Siege Workshop on J, Iron mine on I, Blacksmith on F, Armourer on M, then Demolish on X', () => {
    expect(BUILD_TOOLS.map((e) => [e.label(EN), e.key])).toEqual([
      ['Keep', 'Digit1'],
      ['Hovel', 'Digit2'],
      ['Woodcutter', 'Digit3'],
      ['Quarry', 'Digit6'],
      ['Farm', 'Digit7'],
      ['Thin wall', 'Digit4'],
      ['Low wall', 'Digit5'],
      ['Wall', 'Digit8'],
      ['Great wall', 'KeyH'],
      ['Gate', 'Digit9'],
      ['Great gate', 'KeyG'],
      ['Tower', 'Digit0'],
      ['Round tower', 'KeyO'],
      ['Stairs', 'KeyT'],
      ['Barracks', 'KeyB'],
      ['Siege Workshop', 'KeyJ'],
      ['Iron mine', 'KeyI'],
      ['Blacksmith', 'KeyF'],
      ['Armourer', 'KeyM'],
      ['Demolish', 'KeyX'],
    ]);
    expect(BUILD_TOOLS.slice(0, 19).map((e) => e.tool)).toEqual(
      [
        ObjectKind.Keep,
        ObjectKind.Hovel,
        ObjectKind.WoodcutterHut,
        ObjectKind.Quarry,
        ObjectKind.WheatFarm,
        ObjectKind.ThinWall,
        ObjectKind.LowWall,
        ObjectKind.Wall,
        ObjectKind.GreatWall,
        ObjectKind.Gate,
        ObjectKind.GreatGate,
        ObjectKind.Tower,
        ObjectKind.RoundTower,
        ObjectKind.Stairs,
        ObjectKind.Barracks,
        ObjectKind.SiegeWorkshop,
        ObjectKind.IronMine,
        ObjectKind.Blacksmith,
        ObjectKind.Armourer,
      ].map((kind) => ({ type: 'build', kind })),
    );
    expect(BUILD_TOOLS[19].tool).toEqual(DEMOLISH);
  });
});

describe('BuildController', () => {
  it('does nothing without a tool', () => {
    const { world, controller, messages } = setup();
    expect(controller.tool).toBeNull();
    expect(controller.preview(world, { tx: 1, ty: 1 })).toBeNull();
    expect(controller.click(world, { tx: 1, ty: 1 })).toBeNull();
    expect(world.objectCount).toBe(0);
    expect(messages).toEqual([]);
  });

  it('previews and places a Hovel, keeping the tool', () => {
    const { world, controller, messages } = setup();
    world.spawn(ObjectKind.Tree, 8, 8);
    controller.selectTool(HOVEL);
    expect(controller.preview(world, { tx: 2, ty: 2 })).toEqual({ kind: ObjectKind.Hovel, tx: 2, ty: 2, ok: true });
    expect(controller.preview(world, { tx: 7, ty: 7 })).toEqual({ kind: ObjectKind.Hovel, tx: 7, ty: 7, ok: false });
    const result = controller.click(world, { tx: 2, ty: 2 });
    expect(result?.ok).toBe(true);
    expect(world.objectAt(2, 2)?.kind).toBe(ObjectKind.Hovel);
    expect(controller.tool).toEqual(HOVEL);
    expect(messages).toEqual([]);
  });

  it('ignores a click with no tile', () => {
    const { world, controller, messages } = setup();
    controller.selectTool(HOVEL);
    expect(controller.click(world, null)).toBeNull();
    expect(controller.preview(world, null)).toBeNull();
    expect(world.objectCount).toBe(0);
    expect(messages).toEqual([]);
  });

  it('reports a rejected placement', () => {
    const { world, controller, messages } = setup();
    controller.selectTool(HOVEL);
    controller.click(world, { tx: 2, ty: 2 });
    const result = controller.click(world, { tx: 3, ty: 3 });
    expect(result).toEqual({ ok: false, reason: 'Occupied' });
    expect(messages).toEqual(['Cannot build: occupied']);
    expect(world.objectCount).toBe(1);
  });

  it('rejects a Keep over the map edge without throwing', () => {
    const { world, controller, messages } = setup();
    controller.selectTool(KEEP);
    expect(controller.preview(world, { tx: SIZE - 2, ty: SIZE - 2 })?.ok).toBe(false);
    expect(() => controller.click(world, { tx: SIZE - 2, ty: SIZE - 2 })).not.toThrow();
    expect(messages).toEqual(['Cannot build: out of bounds']);
    expect(world.objectCount).toBe(0);
  });

  it('demolishes buildings but not trees or empty tiles', () => {
    const { world, controller, messages } = setup();
    world.spawn(ObjectKind.Tree, 8, 8);
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 2, ty: 2 });
    controller.selectTool(DEMOLISH);
    expect(controller.preview(world, { tx: 2, ty: 2 })).toBeNull();
    expect(controller.click(world, { tx: 3, ty: 3 })?.ok).toBe(true);
    expect(world.objectAt(2, 2)).toBeUndefined();
    expect(controller.click(world, { tx: 8, ty: 8 })).toEqual({ ok: false, reason: 'NotDemolishable' });
    expect(controller.click(world, { tx: 0, ty: 0 })).toEqual({ ok: false, reason: 'UnknownObject' });
    expect(messages).toEqual(['Cannot demolish: trees cannot be removed', 'Cannot demolish: nothing here']);
    expect(world.objectCount).toBe(1);
  });

  it('selecting null deselects the tool', () => {
    const { world, controller } = setup();
    controller.selectTool(HOVEL);
    controller.selectTool(null);
    expect(controller.tool).toBeNull();
    expect(controller.preview(world, { tx: 1, ty: 1 })).toBeNull();
  });

  it('places into the world passed with each click', () => {
    const { world: worldA, controller } = setup();
    controller.selectTool(HOVEL);
    expect(controller.click(worldA, { tx: 1, ty: 1 })?.ok).toBe(true);
    const worldB = flatWorld();
    expect(controller.click(worldB, { tx: 5, ty: 5 })?.ok).toBe(true);
    expect(worldB.objectAt(5, 5)?.kind).toBe(ObjectKind.Hovel);
    expect(worldA.objectCount).toBe(1);
    expect(worldA.objectAt(5, 5)).toBeUndefined();
  });

  it('previews red and rejects a building the player cannot pay for', () => {
    const { world, controller, messages } = setup(flatWorld(resources(10, 0, 0)));
    controller.selectTool(HOVEL);
    expect(controller.preview(world, { tx: 2, ty: 2 })).toEqual({ kind: ObjectKind.Hovel, tx: 2, ty: 2, ok: false });
    expect(controller.click(world, { tx: 2, ty: 2 })).toEqual({ ok: false, reason: 'NotEnoughResources' });
    expect(messages).toEqual(['Cannot build: not enough wood']);
    expect(world.objectCount).toBe(0);
    expect(world.economy.amount(ResourceKind.Wood)).toBe(10);
  });

  it('names the resource that falls short', () => {
    const { world, controller, messages } = setup(flatWorld(resources(100, 0, 0)));
    controller.selectTool(KEEP);
    controller.click(world, { tx: 2, ty: 2 });
    expect(messages).toEqual(['Cannot build: not enough stone']);
  });

  it('rejects a Quarry off quarry ground', () => {
    const { world, controller, messages } = setup();
    controller.selectTool(QUARRY);
    expect(controller.preview(world, { tx: 2, ty: 2 })?.ok).toBe(false);
    expect(controller.click(world, { tx: 2, ty: 2 })).toEqual({ ok: false, reason: 'NeedsQuarryGround' });
    expect(messages).toEqual(['Cannot build: needs quarry ground']);
  });

  it('places and pays when the cost can be covered', () => {
    const { world, controller, messages } = setup(flatWorld(resources(100, 40, 0)));
    controller.selectTool(KEEP);
    expect(controller.preview(world, { tx: 2, ty: 2 })?.ok).toBe(true);
    expect(controller.click(world, { tx: 2, ty: 2 })?.ok).toBe(true);
    expect(world.economy.amount(ResourceKind.Wood)).toBe(50);
    expect(world.economy.amount(ResourceKind.Stone)).toBe(0);
    expect(messages).toEqual([]);
  });
});

describe('BuildController wall drags', () => {
  const START = { tx: 5, ty: 5 };
  const END = { tx: 9, ty: 5 };

  function stoneSetup(stone = 100): ReturnType<typeof setup> {
    const result = setup(flatWorld(resources(0, stone, 0)));
    result.controller.selectTool(WALL);
    return result;
  }

  it('previews the line from the start to the hovered tile and builds it on finish', () => {
    const { world, controller, messages } = stoneSetup();
    expect(controller.wallDragPreview(world, END)).toBeNull();
    controller.startWallDrag(START);
    expect(controller.isWallDragging).toBe(true);
    const preview = controller.wallDragPreview(world, END);
    expect(preview?.placedCount).toBe(5);
    expect(preview?.cost).toEqual(resources(0, 10, 0));
    expect(controller.wallDragPreview(world, null)?.placedCount).toBe(5); // off the map: still the line to END
    expect(world.objectCount).toBe(0);
    const result = controller.finishWallDrag(world, END);
    expect(result).toEqual({ ok: true, placed: 5, repaired: 0, skipped: 0, unpaid: 0 });
    for (let tx = 5; tx <= 9; tx++) expect(world.objectAt(tx, 5)?.kind).toBe(ObjectKind.Wall);
    expect(world.economy.amount(ResourceKind.Stone)).toBe(90);
    expect(controller.isWallDragging).toBe(false);
    expect(controller.wallDragPreview(world, END)).toBeNull();
    expect(messages).toEqual([]);
  });

  it('does not build on a click with the Wall tool, so the release builds only once', () => {
    const { world, controller } = stoneSetup();
    expect(controller.click(world, START)).toBeNull();
    expect(world.objectCount).toBe(0);
  });

  it('builds nothing after a cancel', () => {
    const { world, controller, messages } = stoneSetup();
    controller.startWallDrag(START);
    expect(controller.cancelWallDrag()).toBe(true);
    expect(controller.isWallDragging).toBe(false);
    expect(controller.cancelWallDrag()).toBe(false);
    expect(controller.finishWallDrag(world, END)).toBeNull();
    expect(world.objectCount).toBe(0);
    expect(messages).toEqual([]);
  });

  it('clears the drag when the tool changes', () => {
    const { world, controller } = stoneSetup();
    controller.startWallDrag(START);
    controller.selectTool(HOVEL);
    expect(controller.wallDragPreview(world, END)).toBeNull();
    controller.selectTool(WALL);
    expect(controller.finishWallDrag(world, END)).toBeNull();
    expect(world.objectCount).toBe(0);
  });

  it('builds a single piece at the start when the drag never left the start tile and the release has no tile', () => {
    const { world, controller } = stoneSetup();
    controller.startWallDrag(START);
    expect(controller.wallDragPreview(world, null)?.tiles).toEqual([START]);
    expect(controller.finishWallDrag(world, null)).toEqual({ ok: true, placed: 1, repaired: 0, skipped: 0, unpaid: 0 });
    expect(world.objectAt(5, 5)?.kind).toBe(ObjectKind.Wall);
    expect(world.objectCount).toBe(1);
  });

  it('builds the line to the last tile seen when the release is off the map', () => {
    const { world, controller } = stoneSetup();
    controller.startWallDrag(START);
    controller.wallDragPreview(world, { tx: 7, ty: 5 });
    controller.wallDragPreview(world, END);
    controller.wallDragPreview(world, null);
    expect(controller.finishWallDrag(world, null)).toEqual({ ok: true, placed: 5, repaired: 0, skipped: 0, unpaid: 0 });
    expect(world.objectCount).toBe(5);
  });

  it('forgets the last tile seen when a new drag starts', () => {
    const { world, controller } = stoneSetup();
    controller.startWallDrag(START);
    controller.wallDragPreview(world, END);
    controller.cancelWallDrag();
    controller.startWallDrag({ tx: 2, ty: 2 });
    expect(controller.finishWallDrag(world, null)).toEqual({ ok: true, placed: 1, repaired: 0, skipped: 0, unpaid: 0 });
    expect(world.objectAt(2, 2)?.kind).toBe(ObjectKind.Wall);
  });

  it('says how many pieces of a partly paid line were built', () => {
    const { world, controller, messages } = stoneSetup(6);
    controller.startWallDrag(START);
    expect(controller.finishWallDrag(world, END)).toEqual({ ok: true, placed: 3, repaired: 0, skipped: 0, unpaid: 2 });
    expect(messages).toEqual(['Wall: 3 of 5 built, not enough stone']);
  });

  it('says nothing when the whole line was paid', () => {
    const { world, controller, messages } = stoneSetup(10);
    controller.startWallDrag(START);
    controller.finishWallDrag(world, END);
    expect(messages).toEqual([]);
  });

  it('keeps the same preview while the end tile, the objects and the stone stay the same', () => {
    const { world, controller } = stoneSetup(10);
    controller.startWallDrag(START);
    const preview = controller.wallDragPreview(world, END);
    expect(controller.wallDragPreview(world, { ...END })).toBe(preview);
    expect(controller.wallDragPreview(world, null)).toBe(preview);
    world.apply({ type: 'placeBuilding', kind: ObjectKind.Wall, tx: 12, ty: 12 }); // spends 2 stone
    const afterStone = controller.wallDragPreview(world, END);
    expect(afterStone).not.toBe(preview);
    expect(afterStone?.placedCount).toBe(4);
    expect(controller.wallDragPreview(world, END)).toBe(afterStone);
    expect(controller.wallDragPreview(world, { tx: 8, ty: 5 })).not.toBe(afterStone);
  });

  it('recomputes the preview when the objects change, even with the stone unchanged', () => {
    const { world, controller } = stoneSetup(10);
    controller.startWallDrag(START);
    const preview = controller.wallDragPreview(world, END);
    world.spawn(ObjectKind.Tree, 7, 5);
    const next = controller.wallDragPreview(world, END);
    expect(next).not.toBe(preview);
    expect(next?.placedCount).toBe(4);
  });

  it('names the missing stone when nothing can be paid', () => {
    const { world, controller, messages } = stoneSetup(0);
    controller.startWallDrag(START);
    expect(controller.finishWallDrag(world, END)).toEqual({ ok: false, reason: 'NotEnoughResources' });
    expect(messages).toEqual(['Cannot build: not enough stone']);
    expect(world.objectCount).toBe(0);
  });

  it('does not start a drag with another tool or without a tile', () => {
    const { world, controller } = stoneSetup();
    controller.startWallDrag(null);
    expect(controller.isWallDragging).toBe(false);
    controller.selectTool(HOVEL);
    controller.startWallDrag(START);
    expect(controller.isWallDragging).toBe(false);
    expect(controller.wallDragPreview(world, END)).toBeNull();
    expect(controller.finishWallDrag(world, END)).toBeNull();
    expect(world.objectCount).toBe(0);
  });
});

describe('keyLabel', () => {
  it('shows a digit or letter key as its character', () => {
    expect(keyLabel('Digit0')).toBe('0');
    expect(keyLabel('KeyX')).toBe('X');
  });
});

describe('BuildController facing', () => {
  const GATE: BuildTool = { type: 'build', kind: ObjectKind.Gate };
  const TOWER: BuildTool = { type: 'build', kind: ObjectKind.Tower };

  it('turns only turnable tools, starting from the automatic facing of the tile', () => {
    const { world, controller } = setup(flatWorld(resources(0, 100, 0)));
    controller.selectTool(WALL);
    expect(controller.canTurn).toBe(false);
    controller.turn(1, world, { tx: 5, ty: 5 });
    expect(controller.facing).toBeNull();
    controller.selectTool(GATE);
    expect(controller.canTurn).toBe(true);
    expect(controller.preview(world, { tx: 5, ty: 5 })?.facing).toBe('east');
    controller.turn(1, world, { tx: 5, ty: 5 });
    expect(controller.facing).toBe('south');
    expect(controller.preview(world, { tx: 5, ty: 5 })?.facing).toBe('south');
    controller.turn(-2, world, { tx: 5, ty: 5 });
    expect(controller.facing).toBe('north');
  });

  it('builds with the chosen facing, and goes back to automatic on Auto or a new tool', () => {
    const { world, controller } = setup(flatWorld(resources(0, 100, 0)));
    controller.selectTool(TOWER);
    controller.turn(1, world, null);
    expect(controller.facing).toBe('west');
    const result = controller.click(world, { tx: 3, ty: 3 });
    expect(result?.ok && 'object' in result && result.object.facing).toBe('west');
    controller.useAutoFacing();
    expect(controller.facing).toBeNull();
    controller.turn(1, world, null);
    controller.selectTool(GATE);
    expect(controller.facing).toBeNull();
  });
});

describe('BuildController in a lockstep match', () => {
  it('sends a placement on, applies nothing and shows no message while it is pending', () => {
    const world = flatWorld();
    const sent: unknown[] = [];
    const messages: string[] = [];
    const inbox = new LockstepInbox(new TurnBuffer(LOCKSTEP_DEFAULTS), (command) => sent.push(command));
    const controller = new BuildController((text) => messages.push(text(EN)), senderFor(inbox));
    controller.selectTool(HOVEL);
    expect(controller.click(world, { tx: 4, ty: 4 })).toEqual({ ok: 'pending' });
    expect(sent).toEqual([{ type: 'placeBuilding', kind: ObjectKind.Hovel, tx: 4, ty: 4, facing: undefined }]);
    expect([...world.objects()]).toEqual([]);
    expect(messages).toEqual([]);
  });
});
