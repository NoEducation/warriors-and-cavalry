// The lobby before a game against the computer: its players are kept here, in a plan the person changes freely. Choosing
// a player and then a castle site moves the player there; a computer's swap button trades sites with the person at once.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { Level } from '../sim/level';
import { type MatchSeat, seatsProblem } from '../sim/match-seat';
import type { IconName } from './icons';
import { type ChartSource, LobbyForm } from './lobby-form';
import { computerName, type SeatLine, YOUR_MARK } from './seat-line';
import { SEAT_ROWS, SeatPlan } from './seat-plan';
import type { SetupChoice } from './setup-panel';

/** What the lobby needs: its title, the seats and seed it opens with, the maps' charts, and what the buttons do. */
export interface MatchLobbyOptions {
  readonly title: TextPick;
  readonly icon: IconName;
  readonly seats: readonly MatchSeat[];
  readonly seedText: string;
  /** The seed typed as `text`, or null when it is not a valid seed. */
  readonly parseSeed: (text: string) => number | null;
  readonly randomSeed: () => number;
  readonly charts: ChartSource;
  readonly texts: TextScope;
  readonly onStart: (choice: SetupChoice) => void;
  /** Runs on Back or Escape, with the seed text and the seats as they were left. */
  readonly onBack: (seedText: string, level: Level, seats: readonly MatchSeat[]) => void;
}

export class MatchLobby {
  private readonly form: LobbyForm;
  private readonly plan: SeatPlan;
  /** The row whose player the next pressed castle site gets. */
  private selected = 0;
  private done = false;

  /** Builds the lobby inside `parent`, asks for its first chart and focuses Start. */
  public constructor(parent: HTMLElement, private readonly options: MatchLobbyOptions) {
    this.plan = new SeatPlan(options.seats);
    this.form = new LobbyForm(parent, {
      ...options,
      back: (m) => m.menu.setup.back,
      start: (m) => m.menu.setup.start,
      notDrawn: (m) => m.menu.lobby.notDrawn,
    }, {
      onSite: (slot) => this.change(() => this.plan.move(this.selected, slot)),
      onSelect: (row) => this.select(row),
      onAdd: (row) => this.addComputer(row),
      onSwap: (row) => this.swapWith(row),
      onRemove: (row) => this.removeComputer(row),
      onLevel: (row, level) => this.change(() => this.plan.setLevel(row, level)),
      onTeam: (row, team) => this.change(() => this.plan.setTeam(row, team)),
      onSeed: () => this.askChart(),
      onStart: () => this.start(),
      onBack: () => this.back(),
    });
    this.form.root.addEventListener('keydown', (event) => {
      if ((event as KeyboardEvent).key === 'Escape') this.back();
    });
    this.askChart();
    this.form.focus();
  }

  /** Takes the lobby off the page and stops its chart and its text bindings. Call when leaving the screen. */
  public remove(): void {
    this.done = true;
    this.form.remove();
  }

  /** Goes back to the menu, handing it the seats and seed as they are now. */
  public back(): void {
    if (this.done) return;
    this.done = true;
    this.options.onBack(this.form.seed.text, this.level, this.plan.seats);
  }

  /** The first computer's level: what a link to this game carries. */
  private get level(): Level {
    return this.plan.seats.find((seat) => seat.computer)?.computer ?? 'medium';
  }

  private select(row: number): void {
    this.selected = row;
    this.update();
  }

  /** Adds a computer as good as the last one and selects it, so that the next press on the map places it. */
  private addComputer(row: number): void {
    this.plan.addComputer(row, this.plan.seats.at(-1)?.computer ?? 'medium');
    this.select(row);
    this.form.focusRow(row);
  }

  /** Trades castle sites between the person playing and the computer in `row`, and selects the person. */
  private swapWith(row: number): void {
    const seat = this.plan.at(row);
    if (seat) this.plan.move(0, seat.slot);
    this.select(0);
  }

  private removeComputer(row: number): void {
    this.plan.remove(row);
    if (this.selected === row) this.selected = 0;
    this.update();
    this.form.focusRow(row);
  }

  private change(change: () => void): void {
    change();
    this.update();
  }

  /** Asks for the chart of the seed as typed; its castle sites decide how many can play. */
  private askChart(): void {
    const seed = this.options.parseSeed(this.form.seed.text);
    this.form.seed.setInvalid(seed === null);
    this.update();
    this.form.draw(seed, (chart) => {
      this.plan.fitSites(chart.homeAreas.length);
      if (!this.plan.at(this.selected)) this.selected = 0;
      this.update();
    });
  }

  /** Shows the plan everywhere: the rows, the map, and whether it can start or why not. */
  private update(): void {
    const problem = seatsProblem(this.plan.seats);
    const lines = Array.from({ length: SEAT_ROWS }, (_, row) => this.line(row));
    const selected = this.selected;
    this.form.show({
      lines,
      selected,
      status: (m) => (problem ? m.menu.lobby[problem] : m.menu.lobby.tip(lines[selected].name(m), selected === 0)),
      problem: problem !== null,
      canStart: problem === null,
    });
  }

  private line(row: number): SeatLine {
    const seat = this.plan.at(row);
    if (!seat) return { seat, name: (m) => m.menu.lobby.add, mark: '', isYou: false, canEdit: false, canRemove: false, canSwap: false, canAdd: this.plan.hasRoom };
    const you = row === 0;
    return {
      seat,
      name: you ? (m) => m.menu.lobby.you : computerName(row),
      mark: you ? YOUR_MARK : String(row),
      isYou: you,
      canEdit: true,
      canRemove: !you,
      canSwap: !you,
      canAdd: false,
    };
  }

  private start(): void {
    if (this.done || seatsProblem(this.plan.seats)) return;
    const seed = this.options.parseSeed(this.form.seed.text);
    if (seed === null) return this.form.seed.focus();
    this.done = true;
    this.options.onStart({ seed, level: this.level, seats: this.plan.seats });
  }
}
