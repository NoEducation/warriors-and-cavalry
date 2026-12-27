// The lobby before a game against the computer: the map with its castle sites, a row per player, the map seed, and Back
// and Start. Choosing a player and then a site moves the player there.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { Level } from '../sim/level';
import { type MatchSeat, seatsProblem } from '../sim/match-seat';
import { iconSvg, type IconName } from './icons';
import { menuButton } from './menu-parts';
import { type MapChart, rowName, SeatMap } from './seat-map';
import { SEAT_ROWS, SeatPlan } from './seat-plan';
import { SeatRow } from './seat-row';
import { SeedLine } from './seed-line';
import type { SetupChoice } from './setup-panel';

/** Makes the chart of a seed's map and hands it to `show` (null when it failed); a newer call or `null` ends the last. */
export type ChartSource = (seed: number | null, show: (chart: MapChart | null) => void) => void;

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
  private readonly form: HTMLFormElement;
  private readonly plan: SeatPlan;
  private readonly map: SeatMap;
  private readonly rows: readonly SeatRow[];
  private readonly seed: SeedLine;
  private readonly status: HTMLDivElement;
  private readonly startButton: HTMLButtonElement;
  /** The row whose player the next pressed castle site gets. */
  private selected = 0;
  private done = false;

  /** Builds the lobby inside `parent`, asks for its first chart and focuses Start. */
  public constructor(parent: HTMLElement, private readonly options: MatchLobbyOptions) {
    const texts = options.texts;
    this.plan = new SeatPlan(options.seats);
    this.form = parent.appendChild(document.createElement('form'));
    this.form.className = 'setup-panel match-lobby plaque';
    texts.bindAttribute(this.form, 'aria-label', options.title);
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.start();
    });
    this.form.addEventListener('keydown', (event) => {
      if ((event as KeyboardEvent).key === 'Escape') this.back();
    });
    const heading = this.form.appendChild(document.createElement('header'));
    heading.innerHTML = iconSvg(options.icon);
    texts.bind(heading.appendChild(document.createElement('h2')), options.title);
    this.map = new SeatMap(this.form, texts, (slot) => this.change(() => this.plan.move(this.selected, slot)));
    const side = this.form.appendChild(document.createElement('div'));
    side.className = 'seats';
    this.rows = this.seatList(side);
    this.seed = new SeedLine(side, texts, {
      text: options.seedText,
      randomSeed: options.randomSeed,
      onChange: () => this.askChart(),
      onEnter: () => this.start(),
    });
    this.status = side.appendChild(document.createElement('div'));
    this.status.className = 'status';
    this.status.setAttribute('role', 'status');
    const actions = this.form.appendChild(document.createElement('div'));
    actions.className = 'setup-actions';
    actions.appendChild(menuButton((m) => m.menu.setup.back, () => this.back(), texts)).className = 'back';
    this.startButton = actions.appendChild(menuButton((m) => m.menu.setup.start, () => this.start(), texts));
    this.startButton.className = 'primary';
    this.update();
    this.askChart();
    // Without scrolling: on a phone the lobby is taller than the screen, and it opens at its map.
    this.startButton.focus({ preventScroll: true });
  }

  /** Takes the lobby off the page and stops its chart and its text bindings. Call when leaving the screen. */
  public remove(): void {
    this.done = true;
    this.options.charts(null, () => {});
    this.form.remove();
    this.options.texts.dispose();
  }

  /** Goes back to the menu, handing it the seats and seed as they are now. */
  public back(): void {
    if (this.done) return;
    this.done = true;
    this.options.onBack(this.seed.text, this.level, this.plan.seats);
  }

  /** The first computer's level: what a link to this game carries. */
  private get level(): Level {
    return this.plan.seats.find((seat) => seat.computer)?.computer ?? 'medium';
  }

  private seatList(parent: HTMLElement): readonly SeatRow[] {
    const { texts } = this.options;
    const head = parent.appendChild(document.createElement('div'));
    head.className = 'seat-head';
    for (const pick of [(m) => m.menu.lobby.players, (m) => m.menu.lobby.level, (m) => m.menu.lobby.team] as TextPick[]) {
      texts.bind(head.appendChild(document.createElement('span')), pick);
    }
    const list = parent.appendChild(document.createElement('ul'));
    return Array.from({ length: SEAT_ROWS }, (_, row) => new SeatRow(list, texts, row, {
      onSelect: () => this.select(row),
      onAdd: () => this.addComputer(row),
      onRemove: () => this.removeComputer(row),
      onLevel: (level) => this.change(() => this.plan.setLevel(row, level)),
      onTeam: (team) => this.change(() => this.plan.setTeam(row, team)),
    }));
  }

  private select(row: number): void {
    this.selected = row;
    this.update();
  }

  /** Adds a computer as good as the last one and selects it, so that the next press on the map places it. */
  private addComputer(row: number): void {
    this.plan.addComputer(row, this.plan.seats.at(-1)?.computer ?? 'medium');
    this.select(row);
    this.rows[row].focus();
  }

  private removeComputer(row: number): void {
    this.plan.remove(row);
    if (this.selected === row) this.selected = 0;
    this.update();
    this.rows[row].focus();
  }

  private change(change: () => void): void {
    change();
    this.update();
  }

  /** Asks for the chart of the seed as typed; its castle sites decide how many can play. */
  private askChart(): void {
    const seed = this.options.parseSeed(this.seed.text);
    this.seed.setInvalid(seed === null);
    this.map.wait(seed === null ? (m) => m.menu.seedHint : (m) => m.menu.lobby.drawing);
    this.update();
    this.options.charts(seed, (chart) => {
      if (this.done) return;
      if (!chart) return this.map.wait((m) => m.menu.lobby.notDrawn);
      this.plan.fitSites(chart.homeAreas.length);
      if (!this.plan.at(this.selected)) this.selected = 0;
      this.map.show(chart);
      this.update();
    });
  }

  /** Shows the plan everywhere: the rows, the map, and whether it can start or why not. */
  private update(): void {
    this.rows.forEach((row, index) => row.show(this.plan.at(index), index === this.selected, this.plan.hasRoom));
    this.map.update(this.plan, this.selected);
    const problem = seatsProblem(this.plan.seats);
    const selected = this.selected;
    this.startButton.disabled = problem !== null;
    this.status.dataset.problem = String(problem !== null);
    this.options.texts.bind(this.status, (m) => (problem ? m.menu.lobby[problem] : m.menu.lobby.tip(rowName(selected)(m), selected === 0)));
  }

  private start(): void {
    if (this.done || seatsProblem(this.plan.seats)) return;
    const seed = this.options.parseSeed(this.seed.text);
    if (seed === null) return this.seed.focus();
    this.done = true;
    this.options.onStart({ seed, level: this.level, seats: this.plan.seats });
  }
}
