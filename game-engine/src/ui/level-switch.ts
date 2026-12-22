// A three-way choice of Easy, Medium or Hard: a radio group of buttons with the chosen level's hint under it.
import type { Messages, TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import { type Level, LEVELS } from '../sim/level';

export class LevelSwitch {
  private level: Level;
  private readonly buttons = new Map<Level, HTMLButtonElement>();
  private readonly hint: HTMLDivElement;

  /** Builds the switch in `parent` with `initial` chosen; its words follow `texts`' language. */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    label: TextPick,
    private readonly hints: (m: Messages) => Record<Level, string>,
    initial: Level,
  ) {
    this.level = initial;
    const wrap = parent.appendChild(document.createElement('div'));
    wrap.className = 'level-switch';
    texts.bind(wrap.appendChild(document.createElement('span')), label);
    const group = wrap.appendChild(document.createElement('div'));
    group.className = 'levels';
    group.setAttribute('role', 'radiogroup');
    texts.bindAttribute(group, 'aria-label', label);
    group.addEventListener('keydown', (event) => this.onKey(event as KeyboardEvent));
    for (const level of LEVELS) {
      const button = group.appendChild(document.createElement('button'));
      button.type = 'button';
      button.dataset.level = level;
      button.setAttribute('role', 'radio');
      texts.bind(button, (m) => m.menu.setup.levels[level]);
      button.addEventListener('click', () => this.choose(level, false));
      this.buttons.set(level, button);
    }
    this.hint = wrap.appendChild(document.createElement('div'));
    this.hint.className = 'level-hint';
    this.choose(initial, false);
  }

  /** The chosen level. */
  public get value(): Level {
    return this.level;
  }

  /** Puts the keyboard focus on the chosen level. */
  public focus(): void {
    this.buttons.get(this.level)?.focus();
  }

  private onKey(event: KeyboardEvent): void {
    let step: number;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        step = 1;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        step = -1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const next = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, LEVELS.indexOf(this.level) + step))];
    this.choose(next, true);
  }

  private choose(level: Level, focus: boolean): void {
    this.level = level;
    for (const [value, button] of this.buttons) {
      button.setAttribute('aria-checked', String(value === level));
      button.tabIndex = value === level ? 0 : -1;
    }
    this.texts.bind(this.hint, (m) => this.hints(m)[level]);
    if (focus) this.focus();
  }
}
