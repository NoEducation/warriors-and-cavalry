// The start screen: the game's name, the menu (one entry per game type), the player and the chronicle, each in its own
// corner. Pressing an entry opens its setup screen (level and map seed), or starts its game type at once when it has
// none. Its text follows the player's language without being built again.
import type { Messages, TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { Level } from '../sim/level';
import { SetupPanel, type SetupChoice } from './setup-panel';
import { type IconName, iconSvg } from './icons';
import type { LanguageChoice } from './language-switch';
import type { SoundChoice } from './sound-control';
import { menuChronicle, menuPlayer, menuTitle } from './menu-corners';

/** What an entry's setup screen says: the label of its level switch and the hint under each level. */
export interface EntrySetup {
  readonly levelLabel: TextPick;
  readonly hints: (m: Messages) => Record<Level, string>;
}

/** One menu entry: the game type it starts, its words and icon, whether it is the main one, and its setup screen. */
export interface MenuEntry<T extends string> {
  readonly value: T;
  readonly label: TextPick;
  readonly icon: IconName;
  readonly primary: boolean;
  /** The setup screen the entry opens before it starts, or null when pressing it starts at once. */
  readonly setup: EntrySetup | null;
}

/**
 * What the start screen needs from the game: its first seed and level, how to read and roll seeds, the entries with the
 * one focused first, which setup screen to open at once, what an entry does, the texts to bind, the language switch and
 * the player's name.
 */
export interface StartMenuOptions<T extends string> {
  readonly initialSeed: number;
  /** The seed typed as `text`, or null when it is not a valid seed. */
  readonly parseSeed: (text: string) => number | null;
  readonly randomSeed: () => number;
  readonly entries: readonly MenuEntry<T>[];
  /** The level a setup screen shows first. */
  readonly initialLevel: Level;
  /** The entry with the keyboard focus at first, which Enter starts. */
  readonly focused: T;
  /** The entry whose setup screen is open from the start (a link to it), or null for the main panel. */
  readonly openSetup: T | null;
  /** Runs when the player starts a game type, with the setup screen's choice or null; the menu has hidden itself. */
  readonly onStart: (type: T, choice: SetupChoice | null) => void;
  /** The menu's own text bindings; the menu disposes them when it hides. */
  readonly texts: TextScope;
  /** A fresh scope for each setup screen, which disposes it when it closes. */
  readonly newScope: () => TextScope;
  readonly language: LanguageChoice;
  readonly playerName: TextPick;
  /** The sound settings, shown in the player's corner. */
  readonly sound: SoundChoice;
}

export class StartMenu<T extends string> {
  private readonly form: HTMLFormElement;
  private readonly serverStatus: HTMLDivElement;
  private readonly buttons = new Map<T, HTMLButtonElement>();
  private readonly texts: TextScope;
  private setup: SetupPanel | null = null;
  /** The seed text and level of the next setup screen: what the player left in the last one. */
  private seedText: string;
  private level: Level;

  /** Builds the screen inside `root` and shows it, the focused entry focused. `root` should cover the window. */
  public constructor(
    private readonly root: HTMLElement,
    private readonly options: StartMenuOptions<T>,
  ) {
    const texts = (this.texts = options.texts);
    this.seedText = String(options.initialSeed);
    this.level = options.initialLevel;
    root.appendChild(menuTitle(texts));
    const form = (this.form = root.appendChild(document.createElement('form')));
    form.className = 'start-panel plaque';
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.start((event as SubmitEvent).submitter ?? null);
    });
    for (const entry of options.entries) form.appendChild(this.entryButton(entry));
    root.appendChild(menuPlayer(options.playerName, options.language, options.sound, texts));
    this.serverStatus = document.createElement('div');
    this.serverStatus.className = 'server-status';
    root.appendChild(menuChronicle(this.serverStatus, texts));
    this.setServerStatus((m) => m.menu.server.checking, 'checking');
    root.hidden = false;
    form.hidden = false;
    this.buttons.get(options.focused)?.focus();
    const opened = options.entries.find((entry) => entry.value === options.openSetup);
    if (opened) this.openSetup(opened);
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
    this.setup?.remove();
    this.setup = null;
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

  /** Starts the entry `submitter` is, or else the focused entry, or else the first enabled one. */
  private start(submitter: HTMLElement | null): void {
    const enabled = [...this.buttons].filter(([, button]) => !button.disabled);
    const pressed = enabled.find(([, button]) => button === submitter);
    const chosen = pressed ?? enabled.find(([value]) => value === this.options.focused) ?? enabled[0];
    if (!chosen) return;
    const entry = this.options.entries.find((candidate) => candidate.value === chosen[0]);
    if (entry?.setup) {
      this.openSetup(entry);
      return;
    }
    this.hide();
    this.options.onStart(chosen[0], null);
  }

  /** Hides the main panel and shows the setup screen of `entry`, with the seed text and level kept from before. */
  private openSetup(entry: MenuEntry<T>): void {
    const setup = entry.setup;
    if (!setup || this.setup) return;
    this.form.hidden = true;
    const panel = new SetupPanel(this.root, {
      title: entry.label,
      levelLabel: setup.levelLabel,
      hints: setup.hints,
      level: this.level,
      seedText: this.seedText,
      parseSeed: this.options.parseSeed,
      randomSeed: this.options.randomSeed,
      texts: this.options.newScope(),
      onStart: (choice) => {
        this.hide();
        this.options.onStart(entry.value, choice);
      },
      onBack: (seedText, level) => {
        this.seedText = seedText;
        this.level = level;
        panel.remove();
        this.setup = null;
        this.form.hidden = false;
        this.buttons.get(entry.value)?.focus();
      },
    });
    this.setup = panel;
  }
}
