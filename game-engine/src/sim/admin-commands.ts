// Carries out the commands of admin mode on the realms, the research and the army.
import type { AdminCommand, AdminResult, PlaceUnitsCommand } from './admin-command';
import type { Army } from './army';
import type { GameMap } from './game-map';
import { type Owner, RAIDERS } from './owner';
import { ownerWalkClass, type OwnerWalkHost } from './owner-walk-class';
import type { Realms } from './realms';
import type { Researches } from './researches';
import { spreadTiles } from './spread-tiles';
import { canClimb } from './unit-kind';
import { isGroundLevel, WalkClass, type WalkClassOf } from './walk-rules';

export class AdminCommands {
  /** Admin commands for `world`, acting on its `realms`, `researches` and `army`. Create once per world. */
  public constructor(
    private readonly world: OwnerWalkHost & { readonly map: GameMap },
    private readonly realms: Realms,
    private readonly researches: Researches,
    private readonly army: Army,
  ) {}

  /** Executes `command` for `slot`; on failure nothing changes. Call from `World.applyAdmin`. */
  public apply(command: AdminCommand, slot: Owner): AdminResult {
    const realm = this.realms.of(slot);
    if (!realm) return { ok: false, reason: 'UnknownOwner' };
    if (command.type === 'placeUnits') return this.placeUnits(command);
    if (command.type === 'setUnlimited') realm.economy.setUnlimited(command.unlimited);
    else if (command.type === 'grantResource') realm.economy.grant(command.kind, command.amount);
    else this.researches.finishAll(slot);
    return { ok: true };
  }

  private placeUnits({ owner, unitKind, count, tx, ty }: PlaceUnitsCommand): AdminResult {
    if (owner !== RAIDERS && !this.realms.of(owner)) return { ok: false, reason: 'UnknownOwner' };
    const seen = ownerWalkClass(this.world, owner);
    // Horses and siege engines find the top level closed, so they spread over the ground beside it.
    const walkClass: WalkClassOf = canClimb(unitKind) ? seen : (x, y) => (isGroundLevel(seen(x, y)) ? seen(x, y) : WalkClass.Blocked);
    const { width, height } = this.world.map;
    const held = new Map<number, number>();
    for (const { tx: x, ty: y } of this.army.units()) held.set(y * width + x, (held.get(y * width + x) ?? 0) + 1);
    const tiles = spreadTiles({ width, height, walkClass, held, objectAt: (x, y) => this.world.objectAt(x, y) }, tx, ty, count);
    // Without any room `spreadTiles` answers the tile itself.
    if (walkClass(tiles[0].tx, tiles[0].ty) === WalkClass.Blocked) return { ok: false, reason: 'NoRoom' };
    for (const tile of tiles) this.army.spawn(owner, unitKind, tile.tx, tile.ty);
    return { ok: true };
  }
}
