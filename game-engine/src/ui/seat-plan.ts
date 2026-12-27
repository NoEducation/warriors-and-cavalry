// The seats of a match while its lobby is open: one row per player, the first of them the person playing. A row keeps
// its place in the list whatever castle site its player moves to.
import type { Level } from '../sim/level';
import { type MatchSeat, TEAM_COUNT } from '../sim/match-seat';

/** How many rows a lobby shows: the most players a map can take. */
export const SEAT_ROWS: number = TEAM_COUNT;

export class SeatPlan {
  private readonly rows: (MatchSeat | null)[];
  private siteCount: number = SEAT_ROWS;

  /** A plan whose rows hold `seats` in their order; the rows after them are empty. */
  public constructor(seats: readonly MatchSeat[]) {
    this.rows = Array.from({ length: SEAT_ROWS }, (_, row) => seats[row] ?? null);
  }

  /** The seats in row order, without the empty rows. */
  public get seats(): readonly MatchSeat[] {
    return this.rows.filter((seat) => seat !== null);
  }

  /** How many castle sites the map has. */
  public get sites(): number {
    return this.siteCount;
  }

  /** The seat in `row`, or null when it is empty. */
  public at(row: number): MatchSeat | null {
    return this.rows[row] ?? null;
  }

  /** The row whose player starts on site `slot`, or null when it is free. */
  public rowOn(slot: number): number | null {
    const row = this.rows.findIndex((seat) => seat?.slot === slot);
    return row < 0 ? null : row;
  }

  /** True while the map has a site for one more player. */
  public get hasRoom(): boolean {
    return this.seats.length < this.siteCount;
  }

  /** Puts a computer of `level` in the empty `row`: on the first free site, in the first team nobody has. */
  public addComputer(row: number, level: Level): void {
    if (this.rows[row] || !this.hasRoom) return;
    this.rows[row] = { slot: this.freeSite(), team: this.freeTeam(), computer: level };
  }

  /** Empties `row`. The first row always stays: it is the person playing. */
  public remove(row: number): void {
    if (row > 0) this.rows[row] = null;
  }

  /** Moves `row`'s player to site `slot`; a player already there takes the site left behind. */
  public move(row: number, slot: number): void {
    const seat = this.rows[row];
    if (!seat || slot >= this.siteCount) return;
    const other = this.rowOn(slot);
    if (other !== null) this.change(other, { slot: seat.slot });
    this.change(row, { slot });
  }

  /** Puts `row`'s player in `team`. */
  public setTeam(row: number, team: number): void {
    this.change(row, { team });
  }

  /** Gives `row`'s computer `level`. */
  public setLevel(row: number, level: Level): void {
    this.change(row, { computer: level });
  }

  /**
   * Fits the players on a map with `count` castle sites: those on a site it lacks move to a free one, and the last
   * computers go when there are more players than sites. Call when the lobby shows another map.
   */
  public fitSites(count: number): void {
    this.siteCount = count;
    for (let row = SEAT_ROWS - 1; row > 0 && this.seats.length > count; row--) this.remove(row);
    for (const [row, seat] of this.rows.entries()) {
      if (seat && seat.slot >= count && count > 0) this.change(row, { slot: this.freeSite() });
    }
  }

  private change(row: number, change: Partial<MatchSeat>): void {
    const seat = this.rows[row];
    if (seat) this.rows[row] = { ...seat, ...change };
  }

  private freeSite(): number {
    let slot = 0;
    while (this.rowOn(slot) !== null) slot++;
    return slot;
  }

  private freeTeam(): number {
    let team = 1;
    while (this.seats.some((seat) => seat.team === team)) team++;
    return team;
  }
}
