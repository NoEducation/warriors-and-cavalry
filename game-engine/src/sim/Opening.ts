// The opening stage of a match: a countdown in which the player must raise a Keep, a Granary and a Stockpile (free,
// one of each). All three standing ends it; the time running out first loses the game.
import type { MapObject } from './map-object';
import { ObjectKind } from './object-kind';
import type { PlacementFailure } from './world-command';

/** The buildings of the opening, in the order the player is asked for them. */
export const OPENING_KINDS: readonly ObjectKind[] = Object.freeze([ObjectKind.Keep, ObjectKind.Granary, ObjectKind.Stockpile]);

/** Opening: placing the three buildings; playing: the normal game; lost: the time ran out first. */
export type OpeningPhase = 'opening' | 'playing' | 'lost';

/** Every phase, in a fixed order (its index feeds the checksum). */
export const OPENING_PHASES: readonly OpeningPhase[] = Object.freeze(['opening', 'playing', 'lost'] as const);

/** What UI and the checksum read of the opening. */
export interface OpeningView {
  readonly phase: OpeningPhase;
  readonly ticksLeft: number;
  /** `placed[i]` is true while a building of `OPENING_KINDS[i]` placed in the opening stands. */
  readonly placed: readonly boolean[];
}

export class Opening {
  private phaseNow: OpeningPhase = 'opening';
  private left: number;
  /** Per `OPENING_KINDS` entry: the id of its standing free building, or 0. */
  private readonly standing: number[] = OPENING_KINDS.map(() => 0);
  /** Ids of the buildings placed free in the opening, ascending; they never refund. */
  private readonly free: number[] = [];

  /** An opening that lasts `openingTicks` ticks. Create once per match world. */
  public constructor(openingTicks: number) {
    this.left = openingTicks;
  }

  /** The phase, the ticks left and which opening buildings stand. */
  public get view(): OpeningView {
    return { phase: this.phaseNow, ticksLeft: this.left, placed: this.standing.map((id) => id !== 0) };
  }

  /** The current phase. */
  public get phase(): OpeningPhase {
    return this.phaseNow;
  }

  /** Counts one tick down while the opening lasts; reaching 0 loses it. Call first in every world tick. */
  public tick(): void {
    if (this.phaseNow !== 'opening') return;
    if (--this.left <= 0) {
      this.left = 0;
      this.phaseNow = 'lost';
    }
  }

  /** Why `kind` may not be placed now because of the opening, or null when it may. */
  public kindFailure(kind: ObjectKind): PlacementFailure | null {
    if (this.phaseNow === 'lost') return 'GameOver';
    if (this.phaseNow === 'playing') return null;
    const i = OPENING_KINDS.indexOf(kind);
    if (i < 0) return 'NotDuringOpening';
    return this.standing[i] !== 0 ? 'AlreadyPlaced' : null;
  }

  /** True while placing `kind` costs nothing (an opening building during the opening). */
  public isFree(kind: ObjectKind): boolean {
    return this.phaseNow === 'opening' && OPENING_KINDS.includes(kind);
  }

  /** True when `id` was placed free in the opening, so demolishing it refunds nothing. */
  public isFreeId(id: number): boolean {
    return this.free.includes(id);
  }

  /** The ids placed free in the opening, ascending; for the checksum. */
  public freeIds(): readonly number[] {
    return this.free;
  }

  /** Call for every object added; returns true when this ends the opening (all three buildings stand). */
  public added(object: MapObject): boolean {
    if (this.phaseNow !== 'opening') return false;
    const i = OPENING_KINDS.indexOf(object.kind);
    if (i < 0 || this.standing[i] !== 0) return false;
    this.standing[i] = object.id;
    this.free.push(object.id);
    if (this.standing.some((id) => id === 0)) return false;
    this.phaseNow = 'playing';
    return true;
  }

  /** Call for every object removed: a free building gone during the opening must be placed again. */
  public removed(object: MapObject): void {
    if (this.phaseNow !== 'opening') return;
    const i = this.standing.indexOf(object.id);
    if (i >= 0) this.standing[i] = 0;
  }
}
