// The setup screen of a game: its title, the level, the map seed with its dice, and Back and Start.
import type { Messages, TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { Level } from '../sim/level';
import { iconSvg, type IconName } from './icons';
import { LevelSwitch } from './level-switch';

/** What the player chose: the map seed and the level. */
export interface SetupChoice {
  readonly seed: number;
  readonly level: Level;
}

/** What the setup screen needs: its words, the starting level and seed text, how to read seeds, and what the buttons do. */
export interface SetupPanelOptions {
  readonly title: TextPick;
  readonly icon?: IconName;
  readonly levelLabel: TextPick;
  readonly hints: (m: Messages) => Record<Level, string>;
  readonly level: Level;
  readonly seedText: string;
  /** The seed typed as `text`, or null when it is not a valid seed. */
  readonly parseSeed: (text: string) => number | null;
  readonly randomSeed: () => number;
  readonly texts: TextScope;
  /** Runs when the player starts with a valid seed. */
  readonly onStart: (choice: SetupChoice) => void;
  /** Runs on Back or Escape, with the seed text as typed so far and the level chosen so far. */
  readonly onBack: (seedText: string, level: Level) => void;
}

export class SetupPanel {
  private readonly form: HTMLFormElement;
  private readonly input: HTMLInputElement;
  private readonly hint: HTMLDivElement;
  private readonly levels: LevelSwitch;
  private done = false;

  /** Builds the panel inside `parent` and focuses Start. */
  public constructor(
    parent: HTMLElement,
    private readonly options: SetupPanelOptions,
  ) {
    const texts = options.texts;
    this.form = parent.appendChild(document.createElement('form'));
    this.form.className = 'setup-panel plaque';
    texts.bindAttribute(this.form, 'aria-label', options.title);
    this.form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.start();
    });
    this.form.addEventListener('keydown', (event) => {
      if ((event as KeyboardEvent).key === 'Escape') this.back();
    });
    const heading = this.form.appendChild(document.createElement('header'));
    heading.innerHTML = iconSvg(options.icon ?? 'crest');
    texts.bind(heading.appendChild(document.createElement('h2')), options.title);
    this.levels = new LevelSwitch(this.form, texts, options.levelLabel, options.hints, options.level);
    this.input = this.seedLine();
    this.hint = this.form.appendChild(document.createElement('div'));
    this.hint.className = 'hint';
    const back = this.button(
      'back',
      (m) => m.menu.setup.back,
      () => this.back(),
    );
    const start = this.button(
      'entry primary',
      (m) => m.menu.setup.start,
      () => this.start(),
    );
    const actions = this.form.appendChild(document.createElement('div'));
    actions.className = 'setup-actions';
    actions.appendChild(back);
    actions.appendChild(start);
    start.focus();
  }

  /** Takes the panel off the page and stops its text following the language. Call when leaving the screen. */
  public remove(): void {
    this.form.remove();
    this.options.texts.dispose();
  }

  private button(className: string, pick: TextPick, action: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    this.options.texts.bind(button, pick);
    button.addEventListener('click', action);
    return button;
  }

  /** The seed field and the dice that rolls it; returns the field. */
  private seedLine(): HTMLInputElement {
    const texts = this.options.texts;
    const label = this.form.appendChild(document.createElement('label'));
    label.className = 'seed-line';
    label.innerHTML = iconSvg('map');
    texts.bind(label.appendChild(document.createElement('span')), (m) => m.menu.mapSeed);
    const input = label.appendChild(document.createElement('input'));
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.value = this.options.seedText;
    input.addEventListener('input', () => this.setInvalid(false));
    input.addEventListener('keydown', (event) => {
      if ((event as KeyboardEvent).key !== 'Enter') return;
      event.preventDefault();
      this.start();
    });
    const dice = this.form.appendChild(document.createElement('button'));
    dice.type = 'button';
    dice.className = 'dice';
    dice.innerHTML = iconSvg('dice');
    texts.bindAttribute(dice, 'aria-label', (m) => m.menu.rollSeed);
    texts.bindAttribute(dice, 'title', (m) => m.menu.rollSeed);
    dice.addEventListener('click', () => {
      input.value = String(this.options.randomSeed());
      this.setInvalid(false);
    });
    return input;
  }

  private start(): void {
    if (this.done) return;
    const seed = this.options.parseSeed(this.input.value);
    if (seed === null) {
      this.setInvalid(true);
      this.input.focus();
      return;
    }
    this.done = true;
    this.options.onStart({ seed, level: this.levels.value });
  }

  /** Return the current edits when leaving settings or switching modes. */
  public back(): void {
    if (this.done) return;
    this.done = true;
    this.options.onBack(this.input.value, this.levels.value);
  }

  private setInvalid(invalid: boolean): void {
    this.input.classList.toggle('invalid', invalid);
    this.options.texts.bind(this.hint, (m) => (invalid ? m.menu.seedHint : ''));
  }
}
