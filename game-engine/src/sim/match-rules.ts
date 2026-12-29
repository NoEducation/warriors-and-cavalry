// The match's rules on top of the building rules: home buildings stay in the slot's own home area, gathering
// buildings keep out of other players' areas, and each slot's opening stage limits, frees and times its first
// buildings. Without a match setup, only slot 0 plays and nothing is restricted.
import { checkMatchSetup } from './check-match-setup';
import type { Footprint } from './footprint';
import type { HomeArea } from './home-area';
import { HomeAreas } from './home-areas';
import type { MapObject } from './map-object';
import type { MatchSetup } from './match-setup';
import { OBJECT_KINDS, type ObjectKind, type ObjectKindInfo } from './object-kind';
import type { Allied } from './owner';
import type { Opening, OpeningView } from './opening';
import { NO_RESOURCES, type ResourceAmounts } from './resource-kind';
import { SlotOpenings } from './slot-openings';
import { Teams } from './teams';
import { WarRules } from './war-rules';
import type { CommandFailure, CommandResult, OutcomeView, PlacementFailure, WorldCommand } from './world-command';

/** The outcome outside a war match: always playing. */
const NO_OUTCOME: OutcomeView = Object.freeze({ phase: 'playing', winners: Object.freeze([]), out: Object.freeze([]), beaten: Object.freeze([]) });

const NO_AREAS: readonly HomeArea[] = Object.freeze([]);

/** Commands the opening refuses: everything but building and demolishing. */
const NOT_IN_OPENING: readonly WorldCommand['type'][] = ['upgradeKeep', 'research', 'queueResearch', 'unqueueResearch', 'trainUnit', 'cancelTraining', 'orderMove', 'orderAttack', 'setStance'];

export class MatchRules {
  private readonly openings: SlotOpenings | null;
  /** The war rules; null outside a war match. */
  private readonly war: WarRules | null;
  /** Where each slot may build; null without a match. */
  private readonly areas: HomeAreas | null;
  /** Who fights together. */
  public readonly teams: Teams;

  /**
   * Rules for `setup`; null for a world without a match (tests, tools), where nothing is restricted. Throws a
   * RangeError for an unsound setup; see `checkMatchSetup`.
   */
  public constructor(private readonly setup: MatchSetup | null) {
    if (setup) checkMatchSetup(setup);
    this.teams = new Teams(this.players, setup?.teams);
    this.areas = setup ? new HomeAreas(setup.homeAreas) : null;
    this.openings = setup ? new SlotOpenings(setup.players, setup.openingTicks) : null;
    this.war = setup && !setup.raids && setup.players.length >= 2 ? new WarRules(setup.players, this.teams) : null;
  }

  /** See `Teams.allied`; bound, so it can be passed on. */
  public readonly allied: Allied = (a, b) => this.teams.allied(a, b);

  /** True for a war match: no raids, two or more players fighting each other until one team is left. */
  public get isWar(): boolean {
    return this.war !== null;
  }

  /** How a war match stands; always playing outside one. */
  public get outcome(): OutcomeView {
    return this.war?.view ?? NO_OUTCOME;
  }

  /**
   * The slots whose castle fell since the last call while the match goes on without them, ascending. Call at the start
   * of every world tick, to clear away what they leave behind.
   */
  public takeFallen(): readonly number[] {
    return this.war?.takeFallen() ?? [];
  }

  /** Ends a war match once at most one team is left. Call after every command and at the end of every tick. */
  public settle(): void {
    this.war?.settle();
  }

  /** Puts `slot` out of a war match, as when its Keep falls. Outside a war there is nothing to give up: `UnknownCommand`. */
  public resign(slot: number): CommandResult {
    if (!this.war) return { ok: false, reason: 'UnknownCommand' };
    this.war.resign(slot);
    return { ok: true };
  }

  /** Why `object` may not be demolished now by its owner (a war match's Keep during its opening); else null. */
  public demolishFailure(object: MapObject): CommandFailure | null {
    return this.war?.demolishFailure(object, this.ownerStage(object)?.phase) ?? null;
  }

  /** Every slot's home area as large as it is now, in slot order; [] without a match. See `HomeAreas.all`. */
  public get homeAreas(): readonly HomeArea[] {
    return this.areas?.all ?? NO_AREAS;
  }

  /** Makes the home area of `slot` reach `growth` tiles past its starting radius. Call when its best Keep changes. */
  public growArea(slot: number, growth: number): void {
    this.areas?.fit(slot, growth);
  }

  /** The slot this world's player holds. */
  public get homeSlot(): number {
    return this.setup?.homeSlot ?? 0;
  }

  /** The slots taking part, ascending; [0] without a match. */
  public get players(): readonly number[] {
    return this.setup?.players ?? [0];
  }

  /** The home slot's opening: its phase, time left and placed buildings; null without a match. */
  public get opening(): OpeningView | null {
    return this.openingOf(this.homeSlot);
  }

  /** Slot `slot`'s opening; null without a match or when the slot is not playing. */
  public openingOf(slot: number): OpeningView | null {
    return this.openings?.of(slot)?.view ?? null;
  }

  /** Whether `slot` takes part: one of the setup's players, or slot 0 without a match. */
  public isPlaying(slot: number): boolean {
    return this.openings ? this.openings.has(slot) : slot === 0;
  }

  /** The ids of the buildings placed free in every slot's opening, merged ascending; [] without a match. */
  public freeIds(): readonly number[] {
    return this.openings?.freeIds() ?? [];
  }

  /** Counts every slot's opening down, in slot order (in a war, a lost opening puts its slot out). Call first in every world tick. */
  public tick(): void {
    this.openings?.tick();
    this.war?.tick((slot) => this.stage(slot)?.phase);
  }

  /**
   * Why a command of `type` by `slot` is refused outright: every command once lost (or, in a war, once out or once
   * the match has ended), orders and training in the opening.
   */
  public commandFailure(type: WorldCommand['type'], slot: number): CommandFailure | null {
    if (this.war?.isOver(slot)) return { ok: false, reason: 'GameOver' };
    const phase = this.stage(slot)?.phase;
    if (phase === 'lost') return { ok: false, reason: 'GameOver' };
    if (phase === 'opening' && NOT_IN_OPENING.includes(type)) return { ok: false, reason: 'NotDuringOpening' };
    return null;
  }

  /** Why `slot` may not place a building of `kind` now because of its opening, a war's rules (or a lost game), or null. */
  public placeFailure(kind: ObjectKind, slot: number): PlacementFailure | null {
    return this.war?.placeFailure(kind, slot) ?? this.stage(slot)?.kindFailure(kind) ?? null;
  }

  /** What placing `kind` costs `slot` now: nothing for an opening building during its opening, else its cost. */
  public costOf(kind: ObjectKind, slot: number): ResourceAmounts {
    return this.stage(slot)?.isFree(kind) ? NO_RESOURCES : OBJECT_KINDS[kind].cost;
  }

  /** True when demolishing `object` refunds part of its cost: not for a building its owner placed free in the opening. */
  public refunds(object: MapObject): boolean {
    return !this.ownerStage(object)?.isFreeId(object.id);
  }

  /** Call for every object added; returns true when it ended the home slot's opening and the match has raids. */
  public added(object: MapObject): boolean {
    this.war?.added(object);
    const ended = this.ownerStage(object)?.added(object) ?? false;
    return ended && object.owner === this.homeSlot && this.setup?.raids === true;
  }

  /** Call for every object removed. */
  public removed(object: MapObject): void {
    this.ownerStage(object)?.removed(object);
    this.war?.removed(object);
  }

  /** Why `slot` may not cover `footprint` with a building of kind `info` because of the home areas (see `HomeAreas.failure`); else null. */
  public areaFailure(info: ObjectKindInfo, footprint: Footprint, slot: number): PlacementFailure | null {
    return this.areas?.failure(info, footprint, slot) ?? null;
  }

  /** Slot `slot`'s opening, or null. */
  private stage(slot: number): Opening | null {
    return this.openings?.of(slot) ?? null;
  }

  /** The opening of `object`'s owner; null for an object without an owner. */
  private ownerStage(object: MapObject): Opening | null {
    return object.owner === undefined ? null : this.stage(object.owner);
  }
}
