// The start screen: the game's name, the menu (one entry per game type, the seed line), the player and the chronicle,
// each in its own corner. Pressing an entry starts its game type at once. Its text follows the player's language
// without being built again.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import { type IconName, iconSvg } from './icons';
import type { LanguageChoice } from './language-switch';
import type { SoundChoice } from './sound-control';
import { menuChronicle, menuPlayer, menuTitle } from './menu-corners';

/** One menu entry: the game type it starts, its words and icon, and whether it is the main one. */
export interface MenuEntry<T extends string> {
  readonly value: T;
  readonly label: TextPick;
  readonly icon: IconName;
  readonly primary: boolean;
}

/**
 * What the start screen needs from the game: its first seed, how to read and roll seeds, the entries with the one
 * focused first, what an entry does, the texts to bind, the language switch and the player's name.
 */
export interface StartMenuOptions<T extends string> {
  readonly initialSeed: number;
  /** The seed typed as `text`, or null when it is not a valid seed. */
  readonly parseSeed: (text: string) => number | null;
  readonly randomSeed: () => number;
  readonly entries: readonly MenuEntry<T>[];
  /** The entry with the keyboard focus at first, which Enter in the seed field starts. */
  readonly focused: T;
  /** Runs when the player starts a game type with a valid seed; the menu has hidden itself by then. */
  readonly onStart: (seed: number, type: T) => void;
  /** The menu's own text bindings; the menu disposes them when it hides. */
  readonly texts: TextScope;
  readonly language: LanguageChoice;
  readonly playerName: TextPick;
  /** The sound settings, shown in the player's corner. */
  readonly sound: SoundChoice;
}

export class StartMenu<T extends string> {
  private readonly input: HTMLInputElement;
  private readonly hint: HTMLDivElement;
  private readonly serverStatus: HTMLDivElement;
  private readonly buttons = new Map<T, HTMLButtonElement>();
  private readonly texts: TextScope;

  /** Builds the screen inside `root` and shows it, the focused entry focused. `root` should cover the window. */
  public constructor(
    private readonly root: HTMLElement,
    private readonly options: StartMenuOptions<T>,
  ) {
    const texts = (this.texts = options.texts);
    root.appendChild(menuTitle(texts));
    const form = root.appendChild(document.createElement('form'));
    form.className = 'start-panel plaque';
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.start((event as SubmitEvent).submitter ?? null);
    });
    for (const entry of options.entries) form.appendChild(this.entryButton(entry));
    this.input = this.seedLine(form);
    this.hint = form.appendChild(document.createElement('div'));
    this.hint.className = 'hint';
    root.appendChild(menuPlayer(options.playerName, options.language, options.sound, texts));
    this.serverStatus = document.createElement('div');
    this.serverStatus.className = 'server-status';
    root.appendChild(menuChronicle(this.serverStatus, texts));
    this.setServerStatus((m) => m.menu.server.checking, 'checking');
    root.hidden = false;
    this.buttons.get(options.focused)?.focus();
  }

  /**
   * Shows `text` as the game server's status in the chronicle, looking `state`. Call when the server check answers;
   * safe after `hide` (it then changes nothing on screen).
   */
  public setServerStatus(text: TextPick, state: 'checking' | 'online' | 'offline'): void {
    this.texts.bind(this.serverStatus, text);
    this.serverStatus.dataset.state = state;
  }

  /**
   * Lets the player start game type `value`, or not; the focused entry regains the focus when enabled again. Call when
   * what a type needs (the game server) is there or not.
   */
  public setChoiceEnabled(value: T, enabled: boolean): void {
    const button = this.buttons.get(value);
    if (!button) return;
    button.disabled = !enabled;
    // Disabling took the focus away; give it back if nothing else has it.
    const active = document.activeElement;
    if (enabled && value === this.options.focused && (!active || active === document.body)) button.focus();
  }

  /** Takes the screen away for good. */
  public hide(): void {
    this.root.hidden = true;
    this.root.replaceChildren();
    this.texts.dispose();
  }

  private entryButton(entry: MenuEntry<T>): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'submit';
    button.name = 'type';
    button.value = entry.value;
    button.className = entry.primary ? 'entry primary' : 'entry';
    button.innerHTML = iconSvg(entry.icon);
    this.texts.bind(button.appendChild(document.createElement('span')), entry.label);
    this.buttons.set(entry.value, button);
    return button;
  }

  /** The seed field and the dice that rolls it, in `form`; returns the field. */
  private seedLine(form: HTMLFormElement): HTMLInputElement {
    const label = form.appendChild(document.createElement('label'));
    label.className = 'seed-line';
    this.texts.bind(label.appendChild(document.createElement('span')), (m) => m.menu.mapSeed);
    const input = label.appendChild(document.createElement('input'));
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.value = String(this.options.initialSeed);
    input.addEventListener('input', () => this.setInvalid(false));
    // A browser submits Enter with the form's first button; Enter here means the focused entry instead.
    input.addEventListener('keydown', (event) => {
      if ((event as KeyboardEvent).key !== 'Enter') return;
      event.preventDefault();
      this.start(null);
    });
    const dice = form.appendChild(document.createElement('button'));
    dice.type = 'button';
    dice.className = 'dice';
    dice.innerHTML = iconSvg('dice');
    this.texts.bindAttribute(dice, 'aria-label', (m) => m.menu.rollSeed);
    this.texts.bindAttribute(dice, 'title', (m) => m.menu.rollSeed);
    dice.addEventListener('click', () => {
      input.value = String(this.options.randomSeed());
      this.setInvalid(false);
    });
    return input;
  }

  /** Starts the entry `submitter` is, or else the focused entry, or else the first enabled one. */
  private start(submitter: HTMLElement | null): void {
    const enabled = [...this.buttons].filter(([, button]) => !button.disabled);
    const pressed = enabled.find(([, button]) => button === submitter);
    const chosen = pressed ?? enabled.find(([value]) => value === this.options.focused) ?? enabled[0];
    if (!chosen) return;
    const seed = this.options.parseSeed(this.input.value);
    if (seed === null) {
      this.setInvalid(true);
      this.input.focus();
      return;
    }
    this.hide();
    this.options.onStart(seed, chosen[0]);
  }

  private setInvalid(invalid: boolean): void {
    this.input.classList.toggle('invalid', invalid);
    this.texts.bind(this.hint, (m) => (invalid ? m.menu.seedHint : ''));
  }
}
