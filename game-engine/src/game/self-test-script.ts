// The fixed script of the determinism self-test: what both players do, at fixed ticks, from their own home areas.
// Every command goes through the inbox; a command that fails (not enough wood, no room) fails the same way everywhere.
import type { CommandInbox } from '../multiplayer/command-inbox';
import { ObjectKind } from '../sim/object-kind';
import { UnitKind } from '../sim/unit-kind';
import type { World } from '../sim/world';

/** How far from its centre a building is looked for, in tiles. */
const SEARCH_RADIUS = 30;

/** The free tile nearest (`cx`, `cy`), ring by ring, where `slot` may place `kind`; null when none is near. */
function nearestPlace(world: World, kind: ObjectKind, cx: number, cy: number, slot: number): { tx: number; ty: number } | null {
  for (let r = 0; r <= SEARCH_RADIUS; r++) {
    for (let ty = cy - r; ty <= cy + r; ty++) {
      for (let tx = cx - r; tx <= cx + r; tx++) {
        if (Math.max(Math.abs(tx - cx), Math.abs(ty - cy)) !== r) continue;
        if (world.canPlace(kind, tx, ty, slot).ok) return { tx, ty };
      }
    }
  }
  return null;
}

/** Places `kind` for `slot` on the free tile nearest (`cx`, `cy`), if there is one. */
function build(world: World, inbox: CommandInbox, slot: number, kind: ObjectKind, cx: number, cy: number): void {
  const place = nearestPlace(world, kind, cx, cy, slot);
  if (place) inbox.submit(world, slot, { type: 'placeBuilding', kind, ...place });
}

/** The first building of `kind` owned by `owner`, in id order. */
function firstOf(world: World, kind: ObjectKind, owner: number): { readonly id: number; readonly tx: number; readonly ty: number } | undefined {
  return [...world.objects()].find((object) => object.kind === kind && object.owner === owner);
}

/**
 * What `slot` does before tick `world.tickCount`: its opening at tick 0, a Barracks, two Hovels and a Woodcutter's Hut
 * near its Keep at tick 60, a Spearman every 100 ticks, and from tick 1500 every 150 ticks an attack on the other Keep.
 */
export function playScript(world: World, inbox: CommandInbox, slot: number): void {
  const tick = world.tickCount;
  const home = world.homeAreas.find((area) => area.slot === slot);
  if (!home) return;
  if (tick === 0) for (const kind of [ObjectKind.Keep, ObjectKind.Granary, ObjectKind.Stockpile]) build(world, inbox, slot, kind, home.cx, home.cy);
  const keep = firstOf(world, ObjectKind.Keep, slot);
  if (tick === 60 && keep) {
    for (const kind of [ObjectKind.Barracks, ObjectKind.Hovel, ObjectKind.Hovel, ObjectKind.WoodcutterHut]) build(world, inbox, slot, kind, keep.tx, keep.ty);
  }
  const barracks = firstOf(world, ObjectKind.Barracks, slot);
  if (tick > 0 && tick % 100 === 0 && barracks) inbox.submit(world, slot, { type: 'trainUnit', barracksId: barracks.id, unitKind: UnitKind.Spearman });
  const enemyKeep = [...world.objects()].find((object) => object.kind === ObjectKind.Keep && object.owner !== slot);
  if (tick >= 1500 && tick % 150 === 0 && enemyKeep) {
    const mine = [...world.units()].filter((unit) => unit.owner === slot && unit.hitPoints > 0).map((unit) => unit.id);
    if (mine.length > 0) inbox.submit(world, slot, { type: 'orderAttack', unitIds: mine, targetObjectId: enemyKeep.id });
  }
}
