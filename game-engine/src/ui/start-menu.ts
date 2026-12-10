// The enter menu shown before the game starts: title, a seed field, "Random", the game type and language switches
// and "Start". Its text follows the player's language without being built again.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import { type GameTypeChoice, GameTypeSwitch } from './game-type-switch';
import { type LanguageChoice, LanguageSwitch } from './language-switch';

export type { GameTypeChoice } from './game-type-switch';

/**
 * What the start menu needs from the game: its first seed, how to read and roll seeds, the game types with the one
 * chosen first, what Start does, and the language: the texts to bind and the language switch.
 */
export interface StartMenuOptions<T extends string> {
  readonly initialSeed: number;
  /** The seed typed as `text`, or null when it is not a valid seed. */
  readonly parseSeed: (text: string) => number | null;
  readonly randomSeed: () => number;
  readonly gameTypes: readonly GameTypeChoice<T>[];
  readonly initialGameType: T;
  /** Runs when the player starts with a valid seed and a game type; the menu has hidden itself by then. */
  readonly onStart: (seed: number, gameType: T) => void;
  /** The menu's own text bindings; the menu disposes them when it hides. */
  readonly texts: TextScope;
  readonly language: LanguageChoice;
}

export class StartMenu<T extends string> {
  private readonly input: HTMLInputElement;
  private readonly hint: HTMLDivElement;
  private readonly serverStatus: HTMLDivElement;
  private readonly gameTypes: GameTypeSwitch<T>;
  private readonly texts: TextScope;

  /** Builds the menu inside `root` and shows it, with the seed field focused. `root` should cover the window. */
  public constructor(
    private readonly root: HTMLElement,
    private readonly options: StartMenuOptions<T>,
  ) {
    const texts = (this.texts = options.texts);
    const form = root.appendChild(document.createElement('form'));
    form.className = 'panel menu-panel';
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.start();
    });
    texts.bind(form.appendChild(document.createElement('h1')), (m) => m.menu.title);
    texts.bind(form.appendChild(document.createElement('p')), (m) => m.menu.tagline);

    const label = form.appendChild(document.createElement('label'));
    label.className = 'seed';
    texts.bind(label.appendChild(document.createElement('span')), (m) => m.menu.mapSeed);
    this.input = label.appendChild(document.createElement('input'));
    this.input.inputMode = 'numeric';
    this.input.autocomplete = 'off';
    this.input.spellcheck = false;
    this.input.value = String(options.initialSeed);
    this.input.addEventListener('input', () => this.setInvalid(false));
    const random = label.appendChild(this.button((m) => m.menu.random, 'button'));
    random.addEventListener('click', () => this.rollSeed());

    this.gameTypes = new GameTypeSwitch(options.gameTypes, options.initialGameType, texts);
    form.appendChild(this.gameTypes.element);
    form.appendChild(new LanguageSwitch(options.language, texts).element);
    this.hint = form.appendChild(document.createElement('div'));
    this.hint.className = 'hint';
    form.appendChild(this.button((m) => m.menu.startGame, 'submit')).classList.add('primary');
    this.serverStatus = form.appendChild(document.createElement('div'));
    this.serverStatus.className = 'server-status';
    this.setServerStatus((m) => m.menu.server.checking, 'checking');

    root.hidden = false;
    this.input.focus();
    this.input.select();
  }

  /**
   * Shows `text` as the game server's status under Start, looking `state`. Call when the server check answers; safe
   * after `hide` (it then changes nothing on screen).
   */
  public setServerStatus(text: TextPick, state: 'checking' | 'online' | 'offline'): void {
    this.texts.bind(this.serverStatus, text);
    this.serverStatus.dataset.state = state;
  }

  /**
   * Lets the player choose game type `value`, or not; disabling the chosen type switches to the first type still
   * enabled. Call when what a type needs (e.g. the game server) turns out to be there or not.
   */
  public setChoiceEnabled(value: T, enabled: boolean): void {
    this.gameTypes.setChoiceEnabled(value, enabled);
  }

  /** Takes the menu off the screen for good. */
  public hide(): void {
    this.root.hidden = true;
    this.root.replaceChildren();
    this.texts.dispose();
  }

  private start(): void {
    const seed = this.options.parseSeed(this.input.value);
    if (seed === null) {
      this.setInvalid(true);
      this.input.focus();
      return;
    }
    this.hide();
    this.options.onStart(seed, this.gameTypes.value);
  }

  private rollSeed(): void {
    this.input.value = String(this.options.randomSeed());
    this.setInvalid(false);
  }

  private setInvalid(invalid: boolean): void {
    this.input.classList.toggle('invalid', invalid);
    this.texts.bind(this.hint, (m) => (invalid ? m.menu.seedHint : ''));
  }

  private button(text: TextPick, type: 'button' | 'submit'): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = type;
    this.texts.bind(button, text);
    return button;
  }
}
