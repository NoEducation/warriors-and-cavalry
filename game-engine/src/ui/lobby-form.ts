// What every lobby shows, against the computer or online: the map with its castle sites, a line per player, the map
// seed, a line saying what to do or what is wrong, and the two buttons. Whoever owns it decides what a press does.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { Level } from '../sim/level';
import { iconSvg, type IconName } from './icons';
import { menuButton } from './menu-parts';
import type { SeatLine } from './seat-line';
import { type MapChart, SeatMap } from './seat-map';
import { SEAT_ROWS } from './seat-plan';
import { SeatRow } from './seat-row';
import { SeedLine } from './seed-line';

/** Makes the chart of a seed's map and hands it to `show` (null when it failed); a newer call or `null` ends the last. */
export type ChartSource = (seed: number | null, show: (chart: MapChart | null) => void) => void;

/** What the parts of a lobby do when pressed; `row` is a line's number. */
export interface LobbyFormActions {
  readonly onSite: (slot: number) => void;
  readonly onSelect: (row: number) => void;
  readonly onAdd: (row: number) => void;
  /** The swap button of a line; a lobby whose lines never show one leaves it out. */
  readonly onSwap?: (row: number) => void;
  readonly onRemove: (row: number) => void;
  readonly onLevel: (row: number, level: Level) => void;
  readonly onTeam: (row: number, team: number) => void;
  /** Runs after every change of the seed's text. */
  readonly onSeed: () => void;
  readonly onStart: () => void;
  readonly onBack: () => void;
}

/** What a lobby is built with. */
export interface LobbyFormOptions {
  readonly title: TextPick;
  readonly icon: IconName;
  readonly seedText: string;
  /** True when somebody else chooses the map and starts the game. */
  readonly locked?: boolean;
  /** True when a player can only move to a castle site nobody holds: the others are shut on the map. */
  readonly freeSitesOnly?: boolean;
  readonly randomSeed: () => number;
  readonly charts: ChartSource;
  readonly back: TextPick;
  readonly start: TextPick;
  /** What the map's place says when it cannot be drawn. */
  readonly notDrawn: TextPick;
  readonly texts: TextScope;
}

/** What a lobby shows now. */
export interface LobbyFormState {
  /** One line per row, `SEAT_ROWS` of them. */
  readonly lines: readonly SeatLine[];
  /** The row whose player the next pressed castle site gets. */
  readonly selected: number;
  readonly status: TextPick;
  /** True when `status` says what is wrong. */
  readonly problem: boolean;
  readonly canStart: boolean;
}

export class LobbyForm {
  /** The lobby's element, for its owner's own keys. */
  public readonly root: HTMLFormElement;
  /** The map's seed. */
  public readonly seed: SeedLine;
  private readonly map: SeatMap;
  private readonly rows: readonly SeatRow[];
  private readonly status: HTMLDivElement;
  private readonly startButton: HTMLButtonElement;
  private readonly backButton: HTMLButtonElement;
  private removed = false;

  /** Builds the lobby inside `parent`. Call `show` to fill it and `draw` for its map. */
  public constructor(parent: HTMLElement, private readonly options: LobbyFormOptions, private readonly actions: LobbyFormActions) {
    const { texts } = options;
    this.root = parent.appendChild(document.createElement('form'));
    this.root.className = 'setup-panel match-lobby plaque';
    this.root.dataset.swaps = String(actions.onSwap !== undefined);
    texts.bindAttribute(this.root, 'aria-label', options.title);
    this.root.addEventListener('submit', (event) => {
      event.preventDefault();
      actions.onStart();
    });
    const heading = this.root.appendChild(document.createElement('header'));
    heading.innerHTML = iconSvg(options.icon);
    texts.bind(heading.appendChild(document.createElement('h2')), options.title);
    this.map = new SeatMap(this.root, texts, actions.onSite, options.freeSitesOnly);
    const side = this.root.appendChild(document.createElement('div'));
    side.className = 'seats';
    this.rows = this.seatList(side);
    this.seed = new SeedLine(side, texts, {
      text: options.seedText,
      locked: options.locked,
      randomSeed: options.randomSeed,
      onChange: actions.onSeed,
      onEnter: actions.onStart,
    });
    this.status = side.appendChild(document.createElement('div'));
    this.status.className = 'status';
    this.status.setAttribute('role', 'status');
    const buttons = this.root.appendChild(document.createElement('div'));
    buttons.className = 'setup-actions';
    this.backButton = buttons.appendChild(menuButton(options.back, actions.onBack, texts));
    this.backButton.className = 'back';
    this.startButton = buttons.appendChild(menuButton(options.start, actions.onStart, texts));
    this.startButton.className = 'primary';
    this.startButton.hidden = options.locked === true;
  }

  /** Shows `state` in every part. */
  public show({ lines, selected, status, problem, canStart }: LobbyFormState): void {
    this.rows.forEach((row, index) => row.show(lines[index], index === selected));
    this.map.update(lines, selected);
    this.startButton.disabled = !canStart;
    this.status.dataset.problem = String(problem);
    this.options.texts.bind(this.status, status);
  }

  /**
   * Asks for the map of `seed` and draws it, its castle sites shut until then; null shows how to write a seed. `shown`
   * hears of the chart once it is drawn, to show the players on it again; a newer call, or `remove`, gives this one up.
   */
  public draw(seed: number | null, shown: (chart: MapChart) => void): void {
    this.map.wait(seed === null ? (m) => m.menu.seedHint : (m) => m.menu.lobby.drawing);
    this.options.charts(seed, (chart) => {
      if (this.removed) return;
      if (!chart) return this.map.wait(this.options.notDrawn);
      this.map.show(chart);
      shown(chart);
    });
  }

  /** Puts the keyboard focus on Start, or on the way back when somebody else starts. */
  public focus(): void {
    // Without scrolling: on a phone the lobby is taller than the screen, and it opens at its map.
    (this.startButton.hidden ? this.backButton : this.startButton).focus({ preventScroll: true });
  }

  /** Puts the keyboard focus on the line of `row`. */
  public focusRow(row: number): void {
    this.rows[row].focus();
  }

  /** Takes the lobby off the page and stops its chart and its text bindings. Call when leaving the screen. */
  public remove(): void {
    this.removed = true;
    this.options.charts(null, () => {});
    this.root.remove();
    this.options.texts.dispose();
  }

  private seatList(parent: HTMLElement): readonly SeatRow[] {
    const { texts } = this.options;
    const { onSelect, onAdd, onSwap, onRemove, onLevel, onTeam } = this.actions;
    const head = parent.appendChild(document.createElement('div'));
    head.className = 'seat-head';
    for (const pick of [(m) => m.menu.lobby.players, (m) => m.menu.lobby.level, (m) => m.menu.lobby.team] as TextPick[]) {
      texts.bind(head.appendChild(document.createElement('span')), pick);
    }
    const list = parent.appendChild(document.createElement('ul'));
    return Array.from({ length: SEAT_ROWS }, (_, row) => new SeatRow(list, texts, row, {
      onSelect: () => onSelect(row),
      onAdd: () => onAdd(row),
      onSwap: () => onSwap?.(row),
      onRemove: () => onRemove(row),
      onLevel: (level) => onLevel(row, level),
      onTeam: (team) => onTeam(row, team),
    }));
  }
}
