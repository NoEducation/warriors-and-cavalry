// The enter menu shown before the game starts: title, a seed field, "Random", the game type switch and "Start".

/** One game type the menu offers: its value, its name on the switch and a line saying what it is. */
export interface GameTypeChoice<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly description: string;
}

/**
 * What the start menu needs from the game: its first seed, how to read and roll seeds, the game types with the one
 * chosen first, and what Start does.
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
}

export class StartMenu<T extends string> {
  private readonly input: HTMLInputElement;
  private readonly hint: HTMLDivElement;
  private readonly serverStatus: HTMLDivElement;
  private readonly radios = new Map<T, HTMLInputElement>();
  /** A chosen type that was disabled, and the type chosen in its place; it comes back when enabled again. */
  private displaced: { readonly value: T; readonly by: T } | null = null;
  private gameType: T;

  /** Builds the menu inside `root` and shows it, with the seed field focused. `root` should cover the window. */
  public constructor(
    private readonly root: HTMLElement,
    private readonly options: StartMenuOptions<T>,
  ) {
    this.gameType = options.initialGameType;
    const form = root.appendChild(document.createElement('form'));
    form.className = 'panel menu-panel';
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.start();
    });
    form.appendChild(document.createElement('h1')).textContent = 'Warriors and Cavalry';
    form.appendChild(document.createElement('p')).textContent = 'Raise a keep, put your people to work, hold the land.';

    const label = form.appendChild(document.createElement('label'));
    label.className = 'seed';
    label.appendChild(document.createElement('span')).textContent = 'Map seed';
    this.input = label.appendChild(document.createElement('input'));
    this.input.inputMode = 'numeric';
    this.input.autocomplete = 'off';
    this.input.spellcheck = false;
    this.input.value = String(options.initialSeed);
    this.input.addEventListener('input', () => this.setInvalid(false));
    const random = label.appendChild(this.button('Random', 'button'));
    random.addEventListener('click', () => this.rollSeed());

    form.appendChild(this.gameTypeSwitch());
    this.hint = form.appendChild(document.createElement('div'));
    this.hint.className = 'hint';
    form.appendChild(this.button('Start game', 'submit')).classList.add('primary');
    this.serverStatus = form.appendChild(document.createElement('div'));
    this.serverStatus.className = 'server-status';
    this.setServerStatus('Server: checking…', 'checking');

    root.hidden = false;
    this.input.focus();
    this.input.select();
  }

  /**
   * Shows `text` as the game server's status under Start, looking `state`. Call when the server check answers; safe
   * after `hide` (it then changes nothing on screen).
   */
  public setServerStatus(text: string, state: 'checking' | 'online' | 'offline'): void {
    this.serverStatus.textContent = text;
    this.serverStatus.dataset.state = state;
  }

  /**
   * Lets the player choose game type `value`, or not; disabling the chosen type switches to the first type still
   * enabled. Call when what a type needs (e.g. the game server) turns out to be there or not.
   */
  public setChoiceEnabled(value: T, enabled: boolean): void {
    const radio = this.radios.get(value);
    if (!radio) return;
    radio.disabled = !enabled;
    if (enabled) {
      // Chosen before it was disabled and nothing else chosen since: choose it again.
      if (this.displaced?.value === value && this.displaced.by === this.gameType) this.choose(radio);
      this.displaced = null;
      return;
    }
    if (this.gameType !== value) return;
    const fallback = [...this.radios.values()].find((each) => !each.disabled);
    if (!fallback) return;
    this.choose(fallback);
    this.displaced = { value, by: this.gameType };
  }

  private choose(radio: HTMLInputElement): void {
    radio.checked = true;
    radio.dispatchEvent(new Event('change'));
  }

  /** Takes the menu off the screen for good. */
  public hide(): void {
    this.root.hidden = true;
    this.root.replaceChildren();
  }

  private start(): void {
    const seed = this.options.parseSeed(this.input.value);
    if (seed === null) {
      this.setInvalid(true);
      this.input.focus();
      return;
    }
    this.hide();
    this.options.onStart(seed, this.gameType);
  }

  /** The "Opponent" switch: one radio button per game type, the chosen type's line shown below them. */
  private gameTypeSwitch(): HTMLFieldSetElement {
    const fieldset = document.createElement('fieldset');
    fieldset.className = 'game-type';
    fieldset.appendChild(document.createElement('legend')).textContent = 'Opponent';
    const choices = fieldset.appendChild(document.createElement('div'));
    choices.className = 'choices';
    const description = document.createElement('div');
    description.className = 'description';
    const show = (choice: GameTypeChoice<T>): void => {
      this.gameType = choice.value;
      description.textContent = choice.description;
    };
    for (const choice of this.options.gameTypes) {
      const label = choices.appendChild(document.createElement('label'));
      const radio = label.appendChild(document.createElement('input'));
      radio.type = 'radio';
      radio.name = 'game-type';
      radio.value = choice.value;
      radio.checked = choice.value === this.gameType;
      radio.addEventListener('change', () => show(choice));
      this.radios.set(choice.value, radio);
      label.appendChild(document.createElement('span')).textContent = choice.label;
      if (radio.checked) show(choice);
    }
    fieldset.appendChild(description);
    return fieldset;
  }

  private rollSeed(): void {
    this.input.value = String(this.options.randomSeed());
    this.setInvalid(false);
  }

  private setInvalid(invalid: boolean): void {
    this.input.classList.toggle('invalid', invalid);
    this.hint.textContent = invalid ? 'A seed is a whole number from 0 to 4294967295.' : '';
  }

  private button(text: string, type: 'button' | 'submit'): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = type;
    button.textContent = text;
    return button;
  }
}
