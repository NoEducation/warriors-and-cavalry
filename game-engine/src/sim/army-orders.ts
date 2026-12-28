// A slot's orders to its soldiers: checking an order command and handing a group sent to one tile its tiles.
import type { MoveSpot } from './move-spot';
import type { ArmyHost } from './army-host';
import type { TileCoord } from './tile-coord';
import type { Unit } from './unit';
import { isPlayerSlot, type Owner, RAIDERS } from './owner';
import { spreadTiles } from './spread-tiles';
import { isSiege } from './unit-kind';
import type { UnitTarget } from './unit-view';
import type { CommandFailure, OrderCommand, OrderSuccess, StanceCommand } from './world-command';

export class ArmyOrders {
  /** Orders for the units `units` of `world`. Create once per world. */
  public constructor(
    private readonly world: ArmyHost,
    private readonly units: ReadonlyMap<number, Unit>,
  ) {}

  /**
   * Gives the listed living units of `slot` a `move` or `attack` order. Call with a well-formed command (`World.apply`
   * checks it). Fails, changing nothing, when the move tile is off the map
   * (`OutOfBounds`), the attack target is not a living unit of another side (`UnknownUnit`) or not an attackable
   * building of an enemy slot (`UnknownObject`), a listed id is a living unit of another owner (`NotYours`), or no listed id is a
   * living unit of `slot` (`NoUnits`). Repeated ids count once.
   */
  public apply(command: OrderCommand, slot: Owner): OrderSuccess | CommandFailure {
    const { unitIds } = command;
    let target: UnitTarget | null = null;
    if (command.type === 'orderMove') {
      if (!this.world.map.inBounds(command.tx, command.ty)) return { ok: false, reason: 'OutOfBounds' };
    } else {
      const checked = this.attackTarget(command, slot);
      if ('ok' in checked) return checked;
      target = checked;
    }
    if (unitIds.some((id) => this.isOthers(id, slot))) return { ok: false, reason: 'NotYours' };
    const soldiers = this.soldiers(unitIds, slot);
    if (target?.type === 'unit' && soldiers.length > 0) {
      const fighters = soldiers.filter(unit => !isSiege(unit.kind));
      if (!fighters.length) return { ok: false, reason: 'StructuresOnly' };
      for (const unit of fighters) unit.setOrder('attack', target);
      return { ok: true, ordered: fighters.length };
    }
    if (soldiers.length === 0) return { ok: false, reason: 'NoUnits' };
    if (command.type === 'orderAttack') {
      for (const unit of soldiers) unit.setOrder('attack', target);
    } else {
      const tiles = this.spread(soldiers, command.tx, command.ty);
      soldiers.forEach((unit, i) => unit.setOrder('move', null, tiles[i].tx, tiles[i].ty));
    }
    return { ok: true, ordered: soldiers.length };
  }

  /**
   * Gives the listed living units of `slot` a stance, which they keep through later orders. Fails, changing nothing,
   * when a listed id is a living unit of another owner (`NotYours`) or none is a living unit of `slot` (`NoUnits`).
   */
  public setStance({ unitIds, stance }: StanceCommand, slot: Owner): OrderSuccess | CommandFailure {
    if (unitIds.some((id) => this.isOthers(id, slot))) return { ok: false, reason: 'NotYours' };
    const soldiers = this.soldiers(unitIds, slot);
    if (soldiers.length === 0) return { ok: false, reason: 'NoUnits' };
    for (const unit of soldiers) unit.setStance(stance);
    return { ok: true, ordered: soldiers.length };
  }

  /**
   * The tile each living unit of `slot` among `unitIds` would be sent to by a move order to (tx, ty) given now, in
   * ascending unit id order; [] off the map. Changes nothing: call to show the player an order before it is given.
   */
  public moveSpots(unitIds: readonly number[], tx: number, ty: number, slot: Owner): MoveSpot[] {
    if (!this.world.map.inBounds(tx, ty)) return [];
    const soldiers = this.soldiers(unitIds, slot);
    const tiles = this.spread(soldiers, tx, ty);
    return soldiers.map((unit, i) => ({ unitId: unit.id, tx: tiles[i].tx, ty: tiles[i].ty }));
  }

  /** What an attack order goes for: a living unit of another side, or an attackable building of an enemy slot. */
  private attackTarget(command: Extract<OrderCommand, { type: 'orderAttack' }>, slot: Owner): UnitTarget | CommandFailure {
    if (command.targetUnitId !== undefined) {
      const unitId = command.targetUnitId;
      const target = this.units.get(unitId);
      if (!target || !target.alive || this.world.allied(target.owner, slot)) return { ok: false, reason: 'UnknownUnit' };
      return { type: 'unit', id: unitId };
    }
    const objectId = command.targetObjectId;
    const owner = this.world.objectById(objectId)?.owner;
    if (!this.world.isAttackable(objectId) || !isPlayerSlot(owner) || this.world.allied(owner, slot)) return { ok: false, reason: 'UnknownObject' };
    return { type: 'building', id: objectId };
  }

  /** True when `id` is a living unit owned by someone other than `slot` (another slot or the raiders). */
  private isOthers(id: number, slot: Owner): boolean {
    const unit = this.units.get(id);
    return unit !== undefined && unit.alive && unit.owner !== slot;
  }

  /** The living units of `slot` among `ids`, each once, in ascending id order. */
  private soldiers(ids: readonly number[], slot: Owner): Unit[] {
    const found: Unit[] = [];
    for (const id of new Set(ids)) {
      const unit = this.units.get(id);
      if (unit && unit.alive && unit.owner === slot) found.push(unit);
    }
    return found.sort((a, b) => a.id - b.id);
  }

  /**
   * `n` tiles for `group` sent to (tx, ty) (see `spreadTiles`): tiles other living player soldiers stand on or are
   * walking to count as held, so a group fills the free wall walk instead of crowding onto one tile.
   */
  private spread(group: readonly Unit[], tx: number, ty: number): TileCoord[] {
    const { width, height } = this.world.map;
    const held = new Map<number, number>();
    for (const unit of this.units.values()) {
      if (unit.owner === RAIDERS || !unit.alive || group.includes(unit)) continue;
      const [x, y] = unit.order === 'move' ? [unit.moveTx, unit.moveTy] : [unit.tx, unit.ty];
      held.set(y * width + x, (held.get(y * width + x) ?? 0) + 1);
    }
    return spreadTiles({ width, height, walkClass: (x, y) => this.world.walkClass(x, y), objectAt: (x, y) => this.world.objectAt(x, y), held }, tx, ty, group.length);
  }
}
