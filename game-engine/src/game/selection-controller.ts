// The player's selected soldiers: picking them by click or box, and turning a right-click into an order command.
import type { TextPick } from '../i18n/messages';
import { VoiceCue } from '../audio/sound-cue';
import { ALL_SEEN, type Sight } from '../sim/sight';
import { UNIT_KIND_LIST, type UnitKind } from '../sim/unit-kind';
import type { Stance } from '../sim/stance';
import type { UnitView } from '../sim/unit-view';
import type { SelectedCount } from '../ui/selection-summary';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import type { SubmitResult } from '../multiplayer/command-inbox';
import type { CommandSender } from './command-sender';
import { attackTargetAt } from './attack-target';
import { nearestUnit } from './unit-pick';

/** Lets a soldier of `kind` answer with `cue`. */
export type SoldierVoice = (kind: UnitKind, cue: VoiceCue) => void;

export class SelectionController {
  /** Selected unit ids; render and UI read them, only the player's clicks change them. */
  private readonly ids = new Set<number>();

  /**
   * `send` carries the orders to the world; `speak` gives the soldiers a voice when selected and ordered; only enemies
   * the current `sight` shows can be ordered attacked.
   */
  public constructor(
    private readonly send: CommandSender,
    private readonly speak: SoldierVoice = () => {},
    private readonly confirmOrder: (text: TextPick) => void = () => {},
    private readonly sight: () => Sight = () => ALL_SEEN,
  ) {}

  /** The selected unit ids in ascending order. */
  public get selected(): number[] {
    return [...this.ids].sort((a, b) => a - b);
  }

  /** True when no unit is selected. */
  public get isEmpty(): boolean {
    return this.ids.size === 0;
  }

  /**
   * A left click on `tile`: selects the home slot's soldier on or next to it (with `additive`, toggles it into the
   * selection); clicking nothing clears the selection unless `additive`. True when it hit a soldier.
   */
  public clickAt(world: World, tile: TileCoord, additive: boolean): boolean {
    const unit = nearestUnit(world, tile, world.homeSlot);
    if (!unit) {
      if (!additive) this.ids.clear();
      return false;
    }
    if (!additive) this.ids.clear();
    if (additive && this.ids.has(unit.id)) this.ids.delete(unit.id);
    else {
      this.ids.add(unit.id);
      this.speak(unit.kind, VoiceCue.Select);
    }
    return true;
  }

  /** Selects the home slot's living units among `ids` (a box), replacing the selection unless `additive`. */
  public select(world: World, ids: readonly number[], additive: boolean): void {
    if (!additive) this.ids.clear();
    let first: UnitKind | null = null;
    for (const id of [...ids].sort((a, b) => a - b)) {
      const unit = world.unitById(id);
      if (!unit || unit.owner !== world.homeSlot || unit.hitPoints <= 0) continue;
      this.ids.add(id);
      first ??= unit.kind;
    }
    if (first !== null) this.speak(first, VoiceCue.Select);
  }

  /**
   * A right click on `tile` with the enemy `aimed` at under the cursor, if any: attacks what `attackTargetAt` finds
   * there (the same the highlight shows), else moves. Returns null without a selection.
   */
  public orderAt(world: World, tile: TileCoord, aimed: UnitView | null = null): SubmitResult | null {
    if (this.ids.size === 0) return null;
    const unitIds = this.selected;
    const target = attackTargetAt(world, unitIds, tile, aimed, this.sight());
    if (target?.building) {
      const { id, kind } = target.building;
      const result = this.send(world, { type: 'orderAttack', unitIds, targetObjectId: id });
      return this.voiced(world, VoiceCue.Attack, result, (m) => m.hud.attackOrder(m.names.objects[kind]));
    }
    if (target) {
      const { id, kind } = target.unit;
      const result = this.send(world, { type: 'orderAttack', unitIds, targetUnitId: id });
      return this.voiced(world, VoiceCue.Attack, result, (m) => m.hud.attackOrder(m.names.units[kind]));
    }
    const { tx, ty } = tile;
    const result = this.send(world, { type: 'orderMove', unitIds, tx, ty });
    return this.voiced(world, VoiceCue.Move, result, (m) => m.hud.moveOrder(tx, ty));
  }

  /** Gives the selected soldiers `stance`; null without a selection. */
  public setStance(world: World, stance: Stance): SubmitResult | null {
    return this.ids.size === 0 ? null : this.send(world, { type: 'setStance', unitIds: this.selected, stance });
  }

  /** The stance all selected soldiers of `world` share; null when they differ or none is selected. */
  public stance(world: World): Stance | null {
    let shared: Stance | null = null;
    for (const id of this.ids) {
      const stance = world.unitById(id)?.stance;
      if (stance === undefined) continue;
      if (shared !== null && stance !== shared) return null;
      shared = stance;
    }
    return shared;
  }

  /** Has the first selected soldier answer `cue` when the order `result` was taken; returns `result`. */
  private voiced(world: World, cue: VoiceCue, result: SubmitResult, text: TextPick): SubmitResult {
    if (result.ok) this.confirmOrder(text);
    const first = world.unitById(this.selected[0]);
    if (result.ok && first) this.speak(first.kind, cue);
    return result;
  }

  /** How many selected living units of `world` are of each kind, kinds in display order, kinds with none left out. */
  public counts(world: World): SelectedCount[] {
    const byKind = new Map<UnitKind, number>();
    for (const id of this.ids) {
      const unit = world.unitById(id);
      if (unit && unit.hitPoints > 0) byKind.set(unit.kind, (byKind.get(unit.kind) ?? 0) + 1);
    }
    return UNIT_KIND_LIST.filter((kind) => byKind.has(kind)).map((kind) => ({ kind, count: byKind.get(kind) ?? 0 }));
  }

  /** Forgets selected units that are dead or gone. Call once per frame. */
  public prune(world: World): void {
    for (const id of this.ids) {
      const unit = world.unitById(id);
      if (!unit || unit.hitPoints <= 0) this.ids.delete(id);
    }
  }

  /** Clears the selection (Escape, or a new map). */
  public clear(): void {
    this.ids.clear();
  }
}
