// The rules only a war match has: one Keep per slot, the Keep kept through the opening, and a slot out once its Keep
// falls or its opening runs out, until one team is left.
import type { MapObject } from './map-object';
import { MatchOutcome } from './match-outcome';
import { ObjectKind } from './object-kind';
import type { OpeningPhase } from './opening';
import type { Teams } from './teams';
import type { CommandFailure, OutcomeView, PlacementFailure } from './world-command';

export class WarRules {
  private readonly outcome: MatchOutcome;
  /** Each slot's standing Keep id. */
  private readonly keeps = new Map<number, number>();

  /** Slots already handed out by `takeFallen`. */
  private readonly cleared = new Set<number>();

  /** The rules of a war between `players` (ascending) in `teams`. Create once per war match. */
  public constructor(private readonly players: readonly number[], teams: Teams) {
    this.outcome = new MatchOutcome(players, teams);
  }

  /** How the match stands. */
  public get view(): OutcomeView {
    return this.outcome.view;
  }

  /** True when `slot` may do nothing more: it is out, or the match has ended. */
  public isOver(slot: number): boolean {
    return this.outcome.isEnded || this.outcome.isOut(slot);
  }

  /** Why `slot` may not place a building of `kind`: the game is over for it, or a second Keep; else null. */
  public placeFailure(kind: ObjectKind, slot: number): PlacementFailure | null {
    if (this.isOver(slot)) return 'GameOver';
    return kind === ObjectKind.Keep && this.keeps.has(slot) ? 'OneKeepOnly' : null;
  }

  /** Why `object` may not be demolished now: a Keep while its owner's opening (`phase`) runs; else null. */
  public demolishFailure(object: MapObject, phase: OpeningPhase | undefined): CommandFailure | null {
    return object.kind === ObjectKind.Keep && phase === 'opening' ? { ok: false, reason: 'KeepDuringOpening' } : null;
  }

  /** Puts `slot` out: its player gave up or left. */
  public resign(slot: number): void {
    this.outcome.markOut(slot);
  }

  /** Puts out every slot whose opening `phaseOf` says is lost. Call every tick after the openings count down. */
  public tick(phaseOf: (slot: number) => OpeningPhase | undefined): void {
    for (const slot of this.players) if (phaseOf(slot) === 'lost') this.outcome.markOut(slot);
  }

  /** Call for every object added: notes a slot's Keep. */
  public added(object: MapObject): void {
    if (object.kind === ObjectKind.Keep && object.owner !== undefined) this.keeps.set(object.owner, object.id);
  }

  /** Call for every object removed: a slot whose Keep it was is out. */
  public removed(object: MapObject): void {
    if (object.owner === undefined || this.keeps.get(object.owner) !== object.id) return;
    this.keeps.delete(object.owner);
    this.outcome.markOut(object.owner);
  }

  /** The slots that went out since the last call, ascending; none once the match has ended. See `MatchRules.takeFallen`. */
  public takeFallen(): readonly number[] {
    if (this.outcome.isEnded) return [];
    const fallen = this.players.filter((slot) => this.outcome.isOut(slot) && !this.cleared.has(slot));
    for (const slot of fallen) this.cleared.add(slot);
    return fallen;
  }

  /** Ends the match once at most one team is left; see `MatchOutcome.settle`. */
  public settle(): void {
    this.outcome.settle();
  }
}
