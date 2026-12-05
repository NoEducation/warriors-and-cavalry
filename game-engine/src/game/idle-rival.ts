// A stand-in rival until the computer player arrives: at the start of a war match, each other slot's opening
// buildings are placed in its home area, so it has a castle to attack and does not lose its opening by doing nothing.
import type { CommandInbox } from '../multiplayer/command-inbox';
import type { HomeArea } from '../sim/home-area';
import { ObjectKind } from '../sim/object-kind';
import type { World } from '../sim/world';

/** The opening buildings, in the order they are placed (the Keep first, nearest the area's centre). */
const OPENING: readonly ObjectKind[] = [ObjectKind.Keep, ObjectKind.Granary, ObjectKind.Stockpile];

export class IdleRival {
  /**
   * In a war match, places the Keep, Granary and Stockpile of every slot but the home slot through `inbox`, each on
   * the free tile nearest its home area's centre (ring by ring, row by row). Nothing outside a war match. Call once,
   * right after a world is loaded, never in an online match (each player places their own).
   */
  public build(world: World, inbox: CommandInbox): void {
    if (!world.isWar) return;
    for (const area of world.homeAreas) {
      if (area.slot === world.homeSlot || !world.players.includes(area.slot)) continue;
      for (const kind of OPENING) this.placeNearCentre(world, inbox, area, kind);
    }
  }

  /** Places `kind` for `area`'s slot on the first spot nearest the centre it may take; nothing when none fits. */
  private placeNearCentre(world: World, inbox: CommandInbox, area: HomeArea, kind: ObjectKind): void {
    for (let r = 0; r <= area.radius; r++) {
      for (let ty = area.cy - r; ty <= area.cy + r; ty++) {
        for (let tx = area.cx - r; tx <= area.cx + r; tx++) {
          if (Math.max(Math.abs(tx - area.cx), Math.abs(ty - area.cy)) !== r) continue;
          if (!world.canPlace(kind, tx, ty, area.slot).ok) continue;
          if (inbox.submit(world, area.slot, { type: 'placeBuilding', kind, tx, ty }).ok === true) return;
        }
      }
    }
  }
}
