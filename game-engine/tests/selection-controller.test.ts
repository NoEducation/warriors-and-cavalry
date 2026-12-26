import { EN, PL, type TextPick } from '../src/i18n/messages';
import { type CommandSender, senderFor } from '../src/game/command-sender';
import { LocalInbox } from '../src/multiplayer/local-inbox';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SelectionController } from '../src/game/selection-controller';
import { nearestUnit, unitsInBox } from '../src/game/unit-pick';
import { ObjectKind } from '../src/sim/object-kind';
import { RAIDERS } from '../src/sim/owner';
import { UnitKind } from '../src/sim/unit-kind';
import { combatWorld, place, run, runUntil } from './combat-world';
import { matchSetup, matchWorld, warWorld } from './match-world';

describe('nearestUnit', () => {
  it('finds the unit of a side on or next to the tile, nearest first, and nothing farther', () => {
    const world = combatWorld();
    const a = world.spawnUnit(0, UnitKind.Spearman, 5, 5).id;
    const b = world.spawnUnit(0, UnitKind.Spearman, 6, 5).id;
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 6, 6);
    expect(nearestUnit(world, { tx: 6, ty: 5 }, 0)?.id).toBe(b);
    expect(nearestUnit(world, { tx: 4, ty: 4 }, 0)?.id).toBe(a);
    expect(nearestUnit(world, { tx: 9, ty: 9 }, 0)).toBeNull();
    expect(nearestUnit(world, { tx: 7, ty: 7 }, RAIDERS)?.owner).toBe(RAIDERS);
  });
});

describe('unitsInBox', () => {
  it('keeps the points whose projection falls inside the box, whichever corner it was dragged from', () => {
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    camera.position.set(0, 10, 10);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const points = [
      { id: 1, at: new THREE.Vector3(0, 0, 0) },
      { id: 2, at: new THREE.Vector3(30, 0, 0) },
    ];
    expect(unitsInBox(points, camera, { x: 0.3, y: 0.3 }, { x: -0.3, y: -0.3 })).toEqual([1]);
  });
});

describe('SelectionController', () => {
  it('counts the selected soldiers by kind, in display order, leaving out kinds with none', () => {
    const world = combatWorld();
    const ids = [
      world.spawnUnit(0, UnitKind.Knight, 5, 5).id,
      world.spawnUnit(0, UnitKind.Spearman, 6, 5).id,
      world.spawnUnit(0, UnitKind.Spearman, 7, 5).id,
      world.spawnUnit(RAIDERS, UnitKind.Archer, 8, 5).id,
    ];
    const selection = new SelectionController(senderFor(new LocalInbox()));
    expect(selection.counts(world)).toEqual([]);
    selection.select(world, ids, false);
    expect(selection.counts(world)).toEqual([
      { kind: UnitKind.Spearman, count: 2 },
      { kind: UnitKind.Knight, count: 1 },
    ]);
  });

  it('gives the selected soldiers a stance, and tells the one they share', () => {
    const world = combatWorld();
    const [a, b] = [5, 7].map((tx) => world.spawnUnit(0, UnitKind.Spearman, tx, 5).id);
    const selection = new SelectionController(senderFor(new LocalInbox()));
    expect([selection.setStance(world, 'stand'), selection.stance(world)]).toEqual([null, null]);
    selection.select(world, [a], false);
    expect(selection.setStance(world, 'raze')).toEqual({ ok: true, ordered: 1 });
    expect(selection.stance(world)).toBe('raze');
    selection.select(world, [b], true);
    expect(selection.stance(world)).toBeNull();
  });

  it('attacks the enemy aimed at, wherever the ground under the cursor is', () => {
    const world = combatWorld();
    const mine = world.spawnUnit(0, UnitKind.Spearman, 5, 5).id;
    const foe = world.spawnUnit(RAIDERS, UnitKind.Spearman, 20, 20);
    const selection = new SelectionController(senderFor(new LocalInbox()));
    selection.select(world, [mine], false);
    selection.orderAt(world, { tx: 20, ty: 16 }, foe);
    expect(world.unitById(mine)).toMatchObject({ order: 'attack', target: { type: 'unit', id: foe.id } });
  });

  it('selects a soldier by clicking it, adds with shift, and clears on an empty click', () => {
    const world = combatWorld();
    const a = world.spawnUnit(0, UnitKind.Spearman, 5, 5).id;
    const b = world.spawnUnit(0, UnitKind.Archer, 12, 5).id;
    const selection = new SelectionController(senderFor(new LocalInbox()));
    expect(selection.clickAt(world, { tx: 5, ty: 5 }, false)).toBe(true);
    expect(selection.selected).toEqual([a]);
    selection.clickAt(world, { tx: 12, ty: 6 }, true);
    expect(selection.selected).toEqual([a, b]);
    expect(selection.clickAt(world, { tx: 20, ty: 20 }, false)).toBe(false);
    expect(selection.selected).toEqual([]);
  });

  it('never selects raiders, by click or by box', () => {
    const world = combatWorld();
    const r = world.spawnUnit(RAIDERS, UnitKind.Spearman, 5, 5).id;
    const selection = new SelectionController(senderFor(new LocalInbox()));
    selection.clickAt(world, { tx: 5, ty: 5 }, false);
    selection.select(world, [r], false);
    expect(selection.selected).toEqual([]);
  });

  it("never selects another slot's soldiers, by click or by box", () => {
    const world = combatWorld();
    const other = world.spawnUnit(1, UnitKind.Spearman, 5, 5).id;
    const selection = new SelectionController(senderFor(new LocalInbox()));
    expect(selection.clickAt(world, { tx: 5, ty: 5 }, false)).toBe(false);
    selection.select(world, [other], false);
    expect(selection.selected).toEqual([]);
  });

  it("selects the home slot's soldiers when the home slot is not 0", () => {
    const world = matchWorld({ ...matchSetup(), homeSlot: 1 });
    const slot0 = world.spawnUnit(0, UnitKind.Spearman, 100, 100).id;
    const mine = world.spawnUnit(1, UnitKind.Spearman, 103, 100).id;
    const selection = new SelectionController(senderFor(new LocalInbox()));
    expect(selection.clickAt(world, { tx: 100, ty: 100 }, false)).toBe(false);
    expect(selection.clickAt(world, { tx: 103, ty: 100 }, false)).toBe(true);
    selection.select(world, [slot0, mine], false);
    expect(selection.selected).toEqual([mine]);
    expect(world.soldiers.count).toBe(1);
    expect(world.soldiersOf(0).count).toBe(1);
  });

  it('orders an attack when right-clicking next to a raider, else a move', () => {
    const world = combatWorld();
    const a = world.spawnUnit(0, UnitKind.Spearman, 5, 5).id;
    const r = world.spawnUnit(RAIDERS, UnitKind.Spearman, 20, 20).id;
    const selection = new SelectionController(senderFor(new LocalInbox()));
    selection.select(world, [a], false);
    expect(selection.orderAt(world, { tx: 21, ty: 20 })).toEqual({ ok: true, ordered: 1 });
    expect(world.unitById(a)).toMatchObject({ order: 'attack', target: { type: 'unit', id: r } });
    selection.orderAt(world, { tx: 8, ty: 8 });
    expect(world.unitById(a)).toMatchObject({ order: 'move', moveTx: 8, moveTy: 8 });
    expect(new SelectionController(senderFor(new LocalInbox())).orderAt(world, { tx: 8, ty: 8 })).toBeNull();
  });

  it('drops dead soldiers from the selection, and everything on clear', () => {
    const world = combatWorld();
    place(world, ObjectKind.Keep, 20, 20);
    const a = world.spawnUnit(0, UnitKind.Archer, 5, 5).id;
    const b = world.spawnUnit(0, UnitKind.Spearman, 2, 2).id;
    for (let i = 0; i < 3; i++) world.spawnUnit(RAIDERS, UnitKind.Spearman, 7, 5);
    const selection = new SelectionController(senderFor(new LocalInbox()));
    selection.select(world, [a, b], false);
    runUntil(world, () => world.unitById(a) === undefined, 400);
    selection.prune(world);
    expect(selection.selected).not.toContain(a);
    selection.clear();
    expect(selection.selected).toEqual([]);
    run(world, 1);
  });

  it('a right click on a slot 1 soldier attacks it', () => {
    const world = warWorld();
    const a = world.spawnUnit(0, UnitKind.Spearman, 40, 40).id;
    const enemy = world.spawnUnit(1, UnitKind.Spearman, 60, 60).id;
    const selection = new SelectionController(senderFor(new LocalInbox()));
    selection.select(world, [a], false);
    expect(selection.orderAt(world, { tx: 60, ty: 61 })).toEqual({ ok: true, ordered: 1 });
    expect(world.unitById(a)).toMatchObject({ order: 'attack', target: { type: 'unit', id: enemy } });
  });

  it('a right click on an enemy building attacks it', () => {
    const world = warWorld();
    const a = world.spawnUnit(0, UnitKind.Spearman, 40, 40).id;
    const sent: unknown[] = [];
    const inbox = new LocalInbox();
    const send = senderFor(inbox);
    const recording = ((w, command) => {
      sent.push(command);
      return send(w, command);
    }) as CommandSender;
    const selection = new SelectionController(recording);
    selection.select(world, [a], false);
    const keep = world.objectAt(92, 92)!;
    expect(selection.orderAt(world, { tx: 93, ty: 93 })).toEqual({ ok: true, ordered: 1 });
    expect(sent).toEqual([{ type: 'orderAttack', unitIds: [a], targetObjectId: keep.id }]);
    expect(world.unitById(a)).toMatchObject({ order: 'attack', target: { type: 'building', id: keep.id } });
  });

  it('targets a defended structure when the group includes siege engines', () => {
    const world = warWorld();
    expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.Tower, tx: 98, ty: 89 }, 1).ok).toBe(true);
    const ram = world.spawnUnit(0, UnitKind.BatteringRam, 92, 92);
    world.spawnUnit(1, UnitKind.Archer, 98, 89);
    const selection = new SelectionController(senderFor(new LocalInbox()));
    selection.select(world, [ram.id], false);
    selection.orderAt(world, { tx: 98, ty: 89 });
    expect(ram.target).toEqual({ type: 'building', id: world.objectAt(98, 89)!.id });
  });

  it('a right click on an own building moves there', () => {
    const world = warWorld();
    const a = world.spawnUnit(0, UnitKind.Spearman, 40, 40).id;
    const selection = new SelectionController(senderFor(new LocalInbox()));
    selection.select(world, [a], false);
    expect(selection.orderAt(world, { tx: 28, ty: 23 })?.ok).toBe(true);
    expect(world.unitById(a)?.order).toBe('move');
  });

  it('a right click on a raider still attacks it', () => {
    const world = warWorld();
    const a = world.spawnUnit(0, UnitKind.Spearman, 40, 40).id;
    const r = world.spawnUnit(RAIDERS, UnitKind.Spearman, 60, 60).id;
    const selection = new SelectionController(senderFor(new LocalInbox()));
    selection.select(world, [a], false);
    selection.orderAt(world, { tx: 60, ty: 60 });
    expect(world.unitById(a)).toMatchObject({ order: 'attack', target: { type: 'unit', id: r } });
  });
});

describe('SelectionController voices', () => {
  /** A controller that records what its soldiers say. */
  function voiced(): { selection: SelectionController; said: [UnitKind, string][] } {
    const said: [UnitKind, string][] = [];
    return { selection: new SelectionController(senderFor(new LocalInbox()), (kind, cue) => said.push([kind, cue])), said };
  }

  it('speaks select once for a box of soldiers, as the kind of the lowest id', () => {
    const world = combatWorld();
    const ids = [world.spawnUnit(0, UnitKind.Archer, 5, 5).id, world.spawnUnit(0, UnitKind.Spearman, 6, 5).id];
    const { selection, said } = voiced();
    selection.select(world, ids, false);
    expect(said).toEqual([[UnitKind.Archer, 'select']]);
  });

  it('speaks select when a click hits a soldier, and nothing for an empty click', () => {
    const world = combatWorld();
    world.spawnUnit(0, UnitKind.Spearman, 5, 5);
    const { selection, said } = voiced();
    selection.clickAt(world, { tx: 20, ty: 20 }, false);
    selection.clickAt(world, { tx: 5, ty: 5 }, false);
    expect(said).toEqual([[UnitKind.Spearman, 'select']]);
  });

  it('speaks attack for an order on an enemy and move for an order on open ground', () => {
    const world = combatWorld();
    const id = world.spawnUnit(0, UnitKind.Spearman, 5, 5).id;
    world.spawnUnit(RAIDERS, UnitKind.Spearman, 15, 15);
    const { selection, said } = voiced();
    selection.select(world, [id], false);
    selection.orderAt(world, { tx: 15, ty: 15 });
    selection.orderAt(world, { tx: 9, ty: 2 });
    expect(said).toEqual([
      [UnitKind.Spearman, 'select'],
      [UnitKind.Spearman, 'attack'],
      [UnitKind.Spearman, 'move'],
    ]);
  });

  it('says nothing for an order with no selection', () => {
    const world = combatWorld();
    const { selection, said } = voiced();
    selection.orderAt(world, { tx: 9, ty: 2 });
    expect(said).toEqual([]);
  });
});

it('confirms the precise target in both languages and ignores rejected orders', () => {
  const world = warWorld();
  const messages: TextPick[] = [];
  const selection = new SelectionController(senderFor(new LocalInbox()), undefined, (text) => messages.push(text));
  const id = world.spawnUnit(0, UnitKind.Spearman, 58, 60).id;
  selection.select(world, [id], false);
  expect(world.apply({ type: 'placeBuilding', kind: ObjectKind.LowWall, tx: 85, ty: 85 }, 1).ok).toBe(true);
  world.spawnUnit(1, UnitKind.Archer, 86, 85);
  selection.orderAt(world, { tx: 85, ty: 85 });
  expect(world.unitById(id)?.target).toEqual({ type: 'building', id: world.objectAt(85, 85)!.id });
  selection.orderAt(world, { tx: 86, ty: 85 });
  selection.orderAt(world, { tx: 65, ty: 62 });
  expect(selection.orderAt(world, { tx: -1, ty: -1 })?.ok).toBe(false);
  expect(messages.map((text) => text(EN))).toEqual(['Attack · Enemy Low wall', 'Attack · Enemy Archer', 'Move to (65, 62)']);
  expect(messages.map((text) => text(PL))).toEqual(['Atak · Niski mur wroga', 'Atak · Łucznik wroga', 'Ruch do (65, 62)']);
});
