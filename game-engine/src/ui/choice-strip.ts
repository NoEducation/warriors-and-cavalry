// A row of buttons of which one is chosen: a radio group moved through with the arrow keys.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';

/** What a strip offers: its values in order, each one's text (and tooltip), the first choice and what a new one does. */
export interface ChoiceStripOptions<T extends string | number> {
  readonly className: string;
  /** What the whole strip chooses, for screen readers. */
  readonly label: TextPick;
  readonly values: readonly T[];
  readonly text: (value: T) => TextPick;
  readonly tip?: (value: T) => TextPick;
  readonly initial: T;
  /** Runs when the player chooses a value, also the one already chosen. */
  readonly onChoose: (value: T) => void;
}

/** Which way each arrow key moves the choice. */
const STEPS: Readonly<Record<string, number>> = Object.freeze({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 });

export class ChoiceStrip<T extends string | number> {
  /** The strip's element, for its owner to show or hide. */
  public readonly root: HTMLDivElement;
  private chosen: T;
  private readonly buttons = new Map<T, HTMLButtonElement>();

  /** Builds the strip in `parent`; each button carries its value as `data-value`. Its words follow `texts`' language. */
  public constructor(
    parent: HTMLElement,
    texts: TextScope,
    private readonly options: ChoiceStripOptions<T>,
  ) {
    this.chosen = options.initial;
    this.root = parent.appendChild(document.createElement('div'));
    this.root.className = options.className;
    this.root.setAttribute('role', 'radiogroup');
    texts.bindAttribute(this.root, 'aria-label', options.label);
    this.root.addEventListener('keydown', (event) => this.onKey(event as KeyboardEvent));
    for (const value of options.values) {
      const button = this.root.appendChild(document.createElement('button'));
      button.type = 'button';
      button.dataset.value = String(value);
      button.setAttribute('role', 'radio');
      texts.bind(button, options.text(value));
      if (options.tip) texts.bindAttribute(button, 'title', options.tip(value));
      button.addEventListener('click', () => options.onChoose(value));
      this.buttons.set(value, button);
    }
    this.show(options.initial);
  }

  /** The chosen value. */
  public get value(): T {
    return this.chosen;
  }

  /** Marks `value` as the chosen one, without calling `onChoose`. */
  public show(value: T): void {
    this.chosen = value;
    for (const [each, button] of this.buttons) {
      button.setAttribute('aria-checked', String(each === value));
      button.tabIndex = each === value ? 0 : -1;
    }
  }

  /** Lets the player choose, or only see what is chosen. */
  public setEnabled(enabled: boolean): void {
    for (const button of this.buttons.values()) button.disabled = !enabled;
  }

  /** Puts the keyboard focus on the chosen button. */
  public focus(): void {
    this.buttons.get(this.chosen)?.focus();
  }

  private onKey(event: KeyboardEvent): void {
    const step = STEPS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const { values } = this.options;
    const next = values[Math.max(0, Math.min(values.length - 1, values.indexOf(this.chosen) + step))];
    this.show(next);
    this.options.onChoose(next);
    this.focus();
  }
}
