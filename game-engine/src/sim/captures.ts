// Capturing by holding: another player's soldiers standing on an enemy Tower's top, or beside an enemy Gate, with none
// of its side's soldiers guarding it, make it theirs after `COMBAT_CONFIG.captureTicks`.
import { COMBAT_CONFIG } from './combat-config';
import { Footprint } from './footprint';
import type { MapObject } from './map-object';
import { isGate, ObjectKind } from './object-kind';
import { type Allied, isPlayerSlot, type Owner } from './owner';
import type { UnitView } from './unit-view';

/** What `Captures` reads of the world. `World` satisfies it. */
export interface CaptureHost {
  objectAt(tx: number, ty: number): MapObject | undefined;
  allied: Allied;
}

/** One hold under way: building id, the slot holding it, ticks held. */
export type CaptureHold = readonly [id: number, holder: Owner, ticks: number];

/** A building held this tick and who holds it (-1 for more than one slot). */
interface HeldNow {
  readonly building: MapObject;
  holder: number;
}

const isTower = (kind: ObjectKind): boolean => kind === ObjectKind.Tower;

export class Captures {
  /** Holds under way by building id: the holding slot and the ticks held. */
  private readonly holds = new Map<number, { holder: Owner; ticks: number }>();

  /** Captures on `host`. Create once per world. */
  public constructor(private readonly host: CaptureHost) {}

  /**
   * Counts one tick of every hold: a Gate or Tower held by exactly one other slot's soldiers and not guarded counts up
   * (from 1 for a new holder); any other is dropped. A hold reaching `captureTicks` hands the building to its holder
   * through `transfer`. Call once per tick, after the army, with every unit in ascending id order.
   */
  public tick(units: Iterable<UnitView>, transfer: (object: MapObject, owner: Owner) => void): void {
    const living: UnitView[] = [];
    for (const unit of units) if (unit.hitPoints > 0 && isPlayerSlot(unit.owner)) living.push(unit);
    const held = this.heldBuildings(living);
    const ids = [...held.keys()].sort((a, b) => a - b);
    for (const id of [...this.holds.keys()]) if (!held.has(id)) this.holds.delete(id);
    for (const id of ids) {
      const { building, holder } = held.get(id)!;
      if (holder < 0 || this.guarded(building, living)) {
        this.holds.delete(id);
        continue;
      }
      const hold = this.holds.get(id);
      const ticks = hold && hold.holder === holder ? hold.ticks + 1 : 1;
      if (ticks < COMBAT_CONFIG.captureTicks) {
        this.holds.set(id, { holder, ticks });
        continue;
      }
      this.holds.delete(id);
      transfer(building, holder);
    }
  }

  /** Every hold under way in ascending building id order; for the checksum. */
  public *entries(): Iterable<CaptureHold> {
    const ids = [...this.holds.keys()].sort((a, b) => a - b);
    for (const id of ids) {
      const { holder, ticks } = this.holds.get(id)!;
      yield [id, holder, ticks];
    }
  }

  /** The Gates and Towers some enemy slot's soldier holds: on a Tower's footprint, or on a tile touching a Gate. */
  private heldBuildings(living: readonly UnitView[]): Map<number, HeldNow> {
    const held = new Map<number, HeldNow>();
    const note = (building: MapObject | undefined, owner: Owner, fits: (kind: ObjectKind) => boolean): void => {
      if (!building || !fits(building.kind) || !isPlayerSlot(building.owner) || this.host.allied(building.owner, owner)) return;
      const now = held.get(building.id);
      if (!now) held.set(building.id, { building, holder: owner });
      else if (now.holder !== owner) now.holder = -1;
    };
    for (const unit of living) {
      note(this.host.objectAt(unit.tx, unit.ty), unit.owner, isTower);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) if (dx !== 0 || dy !== 0) note(this.host.objectAt(unit.tx + dx, unit.ty + dy), unit.owner, isGate);
      }
    }
    return held;
  }

  /** True when a soldier of `building`'s owner or an ally stands on the Tower, or within `captureGuardRange` of the Gate. */
  private guarded(building: MapObject, living: readonly UnitView[]): boolean {
    const range = isTower(building.kind) ? 0 : COMBAT_CONFIG.captureGuardRange;
    const { width, height } = Footprint.of(building.kind, building.tx, building.ty);
    return living.some((unit) => {
      if (!this.host.allied(unit.owner, building.owner)) return false;
      const dx = Math.max(building.tx - unit.tx, 0, unit.tx - (building.tx + width - 1));
      const dy = Math.max(building.ty - unit.ty, 0, unit.ty - (building.ty + height - 1));
      return Math.max(dx, dy) <= range;
    });
  }
}
