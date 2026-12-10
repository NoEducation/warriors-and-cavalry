// The start menu's "Opponent" switch: one radio button per game type, the chosen type's line shown below them.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';

/** One game type the menu offers: its value, its name on the switch and a line saying what it is. */
export interface GameTypeChoice<T extends string> {
  readonly value: T;
  readonly label: TextPick;
  readonly description: TextPick;
}

export class GameTypeSwitch<T extends string> {
  /** The switch's fieldset, for the menu to place. */
  public readonly element: HTMLFieldSetElement;
  private readonly radios = new Map<T, HTMLInputElement>();
  /** A chosen type that was disabled, and the type chosen in its place; it comes back when enabled again. */
  private displaced: { readonly value: T; readonly by: T } | null = null;
  private chosen: T;

  /** Builds the switch offering `choices`, with `initial` chosen; its text follows `texts`' language. */
  public constructor(choices: readonly GameTypeChoice<T>[], initial: T, texts: TextScope) {
    this.chosen = initial;
    this.element = document.createElement('fieldset');
    this.element.className = 'game-type';
    texts.bind(this.element.appendChild(document.createElement('legend')), (m) => m.menu.opponent);
    const list = this.element.appendChild(document.createElement('div'));
    list.className = 'choices';
    const description = document.createElement('div');
    description.className = 'description';
    const show = (choice: GameTypeChoice<T>): void => {
      this.chosen = choice.value;
      texts.bind(description, choice.description);
    };
    for (const choice of choices) {
      const label = list.appendChild(document.createElement('label'));
      const radio = label.appendChild(document.createElement('input'));
      radio.type = 'radio';
      radio.name = 'game-type';
      radio.value = choice.value;
      radio.checked = choice.value === initial;
      radio.addEventListener('change', () => show(choice));
      this.radios.set(choice.value, radio);
      texts.bind(label.appendChild(document.createElement('span')), choice.label);
      if (radio.checked) show(choice);
    }
    this.element.appendChild(description);
  }

  /** The game type chosen now. */
  public get value(): T {
    return this.chosen;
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
      if (this.displaced?.value === value && this.displaced.by === this.chosen) this.choose(radio);
      this.displaced = null;
      return;
    }
    if (this.chosen !== value) return;
    const fallback = [...this.radios.values()].find((each) => !each.disabled);
    if (!fallback) return;
    this.choose(fallback);
    this.displaced = { value, by: this.chosen };
  }

  private choose(radio: HTMLInputElement): void {
    radio.checked = true;
    radio.dispatchEvent(new Event('change'));
  }
}
