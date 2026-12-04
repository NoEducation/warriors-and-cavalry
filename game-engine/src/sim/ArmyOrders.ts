// A slot's orders to its soldiers: checking an order command and handing a group sent to one tile its tiles.
import type { ArmyHost } from './ArmyHost';
import type { TileCoord } from './TileCoord';
import type { Unit } from './Unit';
import { type Owner, RAIDERS } from './Owner';
import { spreadTiles } from './spreadTiles';
import type { CommandFailure, OrderCommand, OrderSuccess } from './WorldCommand';

export class ArmyOrders {
  /** Orders for the units `units` of `world`. Create once per world. */
  public constructor(
    private readonly world: ArmyHost,
    private readonly units: ReadonlyMap<number, Unit>,
  ) {}

  /**
   * Gives the listed living units of `slot` a `move` or `attack` order. Fails, changing nothing, when the command is
   * malformed (`UnknownCommand`), the move tile is off the map (`OutOfBounds`), the attack target is not a living unit
   * of another owner (`UnknownUnit`), a listed id is a living unit of another owner (`NotYours`), or no listed id is a
   * living unit of `slot` (`NoUnits`). Repeated ids count once.
   */
  public apply(command: OrderCommand, slot: Owner): OrderSuccess | CommandFailure {
    const { unitIds } = command;
    if (!Array.isArray(unitIds) || !unitIds.every((id) => Number.isSafeInteger(id))) return { ok: false, reason: 'UnknownCommand' };
    if (command.type === 'orderMove') {
      const { tx, ty } = command;
      if (!Number.isSafeInteger(tx) || !Number.isSafeInteger(ty)) return { ok: false, reason: 'UnknownCommand' };
      if (!this.world.map.inBounds(tx, ty)) return { ok: false, reason: 'OutOfBounds' };
    } else {
      const target = this.units.get(command.targetUnitId);
      if (!target || !target.alive || target.owner === slot) return { ok: false, reason: 'UnknownUnit' };
    }
    if (unitIds.some((id) => this.isOthers(id, slot))) return { ok: false, reason: 'NotYours' };
    const soldiers = this.soldiers(unitIds, slot);
    if (soldiers.length === 0) return { ok: false, reason: 'NoUnits' };
    if (command.type === 'orderAttack') {
      for (const unit of soldiers) unit.setOrder('attack', { type: 'unit', id: command.targetUnitId });
    } else {
      const tiles = this.spread(soldiers, command.tx, command.ty);
      soldiers.forEach((unit, i) => unit.setOrder('move', null, tiles[i].tx, tiles[i].ty));
    }
    return { ok: true, ordered: soldiers.length };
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
    const held = new Set<number>();
    for (const unit of this.units.values()) {
      if (unit.owner === RAIDERS || !unit.alive || group.includes(unit)) continue;
      const [x, y] = unit.order === 'move' ? [unit.moveTx, unit.moveTy] : [unit.tx, unit.ty];
      held.add(y * width + x);
    }
    return spreadTiles({ width, height, walkClass: (x, y) => this.world.walkClass(x, y), held }, tx, ty, group.length);
  }
}
