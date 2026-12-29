// One player's row in the lobby: the colour of their castle, their name, a computer's level, their team, and the buttons
// that swap castle sites with a computer and take it away; or, while it is empty, the button that adds one. Both states take the same space. What the
// person looking may not change is shown and shut.
import type { TextScope } from '../i18n/text-scope';
import { type Level, LEVELS } from '../sim/level';
import { TEAM_COUNT } from '../sim/match-seat';
import { ChoiceStrip } from './choice-strip';
import { iconSvg } from './icons';
import { MINIMAP_MARKS } from './minimap-colors';
import type { SeatLine } from './seat-line';

/** What the player can do with a row. */
export interface SeatRowActions {
  readonly onSelect: () => void;
  readonly onAdd: () => void;
  readonly onSwap: () => void;
  readonly onRemove: () => void;
  readonly onLevel: (level: Level) => void;
  readonly onTeam: (team: number) => void;
}

const TEAMS: readonly number[] = Object.freeze(Array.from({ length: TEAM_COUNT }, (_, team) => team + 1));

export class SeatRow {
  private readonly root: HTMLLIElement;
  private readonly name: HTMLButtonElement;
  private readonly label: HTMLElement;
  private readonly levels: ChoiceStrip<Level>;
  private readonly teams: ChoiceStrip<number>;
  private readonly swap: HTMLButtonElement;
  private readonly remove: HTMLButtonElement;
  private readonly add: HTMLButtonElement;

  /** Builds row number `row` in `list`. Call `show` to fill it. */
  public constructor(list: HTMLElement, private readonly texts: TextScope, row: number, actions: SeatRowActions) {
    this.root = list.appendChild(document.createElement('li'));
    this.root.className = 'seat-row';
    this.name = this.button('name', actions.onSelect);
    this.name.innerHTML = iconSvg('lord');
    this.label = this.name.appendChild(document.createElement('span'));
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
    this.swap = this.button('swap', actions.onSwap);
    this.swap.textContent = '⇄';
    this.remove = this.button('remove', actions.onRemove);
    this.remove.textContent = '✕';
    texts.bindAttribute(this.remove, 'aria-label', (m) => m.menu.lobby.remove(row));
    texts.bindAttribute(this.remove, 'title', (m) => m.menu.lobby.remove(row));
    this.add = this.button('add', actions.onAdd);
  }

  /** Shows `line`: its player, or the add button of an empty one; `selected` marks the row. */
  public show(line: SeatLine, selected: boolean): void {
    const { seat, canEdit } = line;
    this.root.dataset.selected = String(selected);
    this.name.setAttribute('aria-pressed', String(selected));
    this.name.hidden = seat === null;
    this.name.disabled = !canEdit;
    this.teams.root.hidden = seat === null;
    this.levels.root.hidden = !seat?.computer;
    this.swap.hidden = !line.canSwap;
    this.remove.hidden = !line.canRemove;
    this.add.hidden = seat !== null;
    this.add.disabled = !line.canAdd;
    this.root.dataset.you = String(line.isYou);
    this.texts.bind(seat ? this.label : this.add, line.name);
    if (!seat) return;
    this.texts.bindAttribute(this.name, 'title', line.name);
    this.texts.bindAttribute(this.swap, 'title', (m) => m.menu.lobby.swap(line.name(m)));
    this.texts.bindAttribute(this.swap, 'aria-label', (m) => m.menu.lobby.swap(line.name(m)));
    this.root.style.setProperty('--slot', MINIMAP_MARKS.slots[seat.slot]);
    this.teams.show(seat.team);
    this.teams.setEnabled(canEdit);
    if (seat.computer) this.levels.show(seat.computer);
    this.levels.setEnabled(canEdit);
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
