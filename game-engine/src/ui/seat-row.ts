// One player's row in the lobby: the colour of their castle, their name, a computer's level, their team, and the button
// that takes a computer away; or, while it is empty, the button that adds one. Both states take the same space.
import type { TextScope } from '../i18n/text-scope';
import { type Level, LEVELS } from '../sim/level';
import { type MatchSeat, TEAM_COUNT } from '../sim/match-seat';
import { ChoiceStrip } from './choice-strip';
import { iconSvg } from './icons';
import { MINIMAP_MARKS } from './minimap-colors';
import { rowName } from './seat-map';

/** What the player can do with a row. */
export interface SeatRowActions {
  readonly onSelect: () => void;
  readonly onAdd: () => void;
  readonly onRemove: () => void;
  readonly onLevel: (level: Level) => void;
  readonly onTeam: (team: number) => void;
}

const TEAMS: readonly number[] = Object.freeze(Array.from({ length: TEAM_COUNT }, (_, team) => team + 1));

export class SeatRow {
  private readonly root: HTMLLIElement;
  private readonly name: HTMLButtonElement;
  private readonly levels: ChoiceStrip<Level>;
  private readonly teams: ChoiceStrip<number>;
  private readonly remove: HTMLButtonElement;
  private readonly add: HTMLButtonElement;

  /** Builds row number `row` in `list`; row 0 is the person playing. Call `show` to fill it. */
  public constructor(list: HTMLElement, texts: TextScope, private readonly row: number, actions: SeatRowActions) {
    this.root = list.appendChild(document.createElement('li'));
    this.root.className = 'seat-row';
    this.name = this.button('name', actions.onSelect);
    if (row === 0) this.name.innerHTML = iconSvg('lord');
    texts.bind(this.name.appendChild(document.createElement('span')), rowName(row));
    this.levels = new ChoiceStrip<Level>(this.root, texts, {
      className: 'levels',
      label: (m) => m.menu.setup.computerLevel,
      values: LEVELS,
      text: (level) => (m) => m.menu.setup.levels[level],
      tip: (level) => (m) => m.menu.setup.computerHints[level],
      initial: 'medium',
      onChoose: actions.onLevel,
    });
    this.teams = new ChoiceStrip<number>(this.root, texts, {
      className: 'teams',
      label: (m) => m.menu.lobby.team,
      values: TEAMS,
      text: (team) => () => String(team),
      tip: (team) => (m) => m.menu.lobby.teamOf(team),
      initial: 1,
      onChoose: actions.onTeam,
    });
    this.remove = this.button('remove', actions.onRemove);
    this.remove.textContent = '✕';
    texts.bindAttribute(this.remove, 'aria-label', (m) => m.menu.lobby.remove(row));
    texts.bindAttribute(this.remove, 'title', (m) => m.menu.lobby.remove(row));
    this.add = this.button('add', actions.onAdd);
    texts.bind(this.add, (m) => m.menu.lobby.add);
  }

  /** Shows `seat`, or the add button when it is null (which works only with `canAdd`); `selected` marks the row. */
  public show(seat: MatchSeat | null, selected: boolean, canAdd: boolean): void {
    this.root.dataset.selected = String(selected);
    this.name.setAttribute('aria-pressed', String(selected));
    this.name.hidden = seat === null;
    this.teams.root.hidden = seat === null;
    this.levels.root.hidden = !seat?.computer;
    this.remove.hidden = seat === null || this.row === 0;
    this.add.hidden = seat !== null;
    this.add.disabled = !canAdd;
    if (!seat) return;
    this.root.style.setProperty('--slot', MINIMAP_MARKS.slots[seat.slot]);
    this.teams.show(seat.team);
    if (seat.computer) this.levels.show(seat.computer);
  }

  /** Puts the keyboard focus on the player's name, or on the add button of an empty row. */
  public focus(): void {
    (this.name.hidden ? this.add : this.name).focus();
  }

  private button(className: string, onClick: () => void): HTMLButtonElement {
    const button = this.root.appendChild(document.createElement('button'));
    button.type = 'button';
    button.className = className;
    button.addEventListener('click', onClick);
    return button;
  }
}
