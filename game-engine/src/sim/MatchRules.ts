// The match's rules on top of the building rules: home buildings stay in the player's own home area, gathering
// buildings keep out of other players' areas, and the opening stage limits, frees and times the first buildings.
// Without a match setup, nothing is restricted.
import type { Footprint } from './Footprint';
import { footprintInside, footprintTouches, type HomeArea } from './homeArea';
import type { MapObject } from './MapObject';
import type { MatchSetup } from './MatchSetup';
import { OBJECT_KINDS, type ObjectKind, type ObjectKindInfo } from './ObjectKind';
import { Opening, type OpeningView } from './Opening';
import { NO_RESOURCES, type ResourceAmounts } from './ResourceKind';
import type { CommandFailure, PlacementFailure, WorldCommand } from './WorldCommand';

/** Commands the opening refuses: everything but building and demolishing. */
const NOT_IN_OPENING: readonly WorldCommand['type'][] = ['trainUnit', 'orderMove', 'orderAttack'];

export class MatchRules {
  private readonly openingStage: Opening | null;

  /** Rules for `setup`; null for a world without a match (tests, tools), where nothing is restricted. */
  public constructor(private readonly setup: MatchSetup | null) {
    this.openingStage = setup ? new Opening(setup.openingTicks) : null;
  }

  /** Every slot's home area in slot order; [] without a match. */
  public get homeAreas(): readonly HomeArea[] {
    return this.setup?.homeAreas ?? [];
  }

  /** The slot the player holds. */
  public get homeSlot(): number {
    return this.setup?.homeSlot ?? 0;
  }

  /** The opening's phase, time left and placed buildings; null without a match. */
  public get opening(): OpeningView | null {
    return this.openingStage?.view ?? null;
  }

  /** The ids of the buildings placed free in the opening, ascending; [] without a match. */
  public freeIds(): readonly number[] {
    return this.openingStage?.freeIds() ?? [];
  }

  /** Counts the opening down. Call first in every world tick. */
  public tick(): void {
    this.openingStage?.tick();
  }

  /** Why a command of `type` is refused outright: every command once lost, orders and training in the opening. */
  public commandFailure(type: WorldCommand['type']): CommandFailure | null {
    const phase = this.openingStage?.phase;
    if (phase === 'lost') return { ok: false, reason: 'GameOver' };
    if (phase === 'opening' && NOT_IN_OPENING.includes(type)) return { ok: false, reason: 'NotDuringOpening' };
    return null;
  }

  /** Why a building of `kind` may not be placed now because of the opening (or a lost game), or null. */
  public placeFailure(kind: ObjectKind): PlacementFailure | null {
    return this.openingStage?.kindFailure(kind) ?? null;
  }

  /** What placing `kind` costs now: nothing for an opening building during the opening, else its cost. */
  public costOf(kind: ObjectKind): ResourceAmounts {
    return this.openingStage?.isFree(kind) ? NO_RESOURCES : OBJECT_KINDS[kind].cost;
  }

  /** True when demolishing `object` refunds part of its cost: not for a building placed free in the opening. */
  public refunds(object: MapObject): boolean {
    return !this.openingStage?.isFreeId(object.id);
  }

  /** Call for every object added; returns true when it ended the opening (raids may start). */
  public added(object: MapObject): boolean {
    return this.openingStage?.added(object) ?? false;
  }

  /** Call for every object removed. */
  public removed(object: MapObject): void {
    this.openingStage?.removed(object);
  }

  /**
   * Why a building of kind `info` may not cover `footprint` because of the home areas: a home building not wholly in
   * the own area (`OutsideHomeArea`), a gathering building touching another slot's area (`InOtherHomeArea`); else null.
   */
  public areaFailure(info: ObjectKindInfo, footprint: Footprint): PlacementFailure | null {
    if (!this.setup) return null;
    const { homeAreas, homeSlot } = this.setup;
    if (!info.gathering) {
      const own = homeAreas.find((area) => area.slot === homeSlot);
      return own && footprintInside(own, footprint) ? null : 'OutsideHomeArea';
    }
    const other = homeAreas.some((area) => area.slot !== homeSlot && footprintTouches(area, footprint));
    return other ? 'InOtherHomeArea' : null;
  }
}
