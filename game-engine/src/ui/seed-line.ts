// The map seed of a setup screen: the typed field and the dice that rolls a new one.
import type { TextScope } from '../i18n/text-scope';
import { iconSvg } from './icons';

/** What a seed line starts with and what it reports. */
export interface SeedLineOptions {
  readonly text: string;
  /** True when the seed is somebody else's to choose: the field can be read and copied, and there is no dice to roll. */
  readonly locked?: boolean;
  readonly randomSeed: () => number;
  /** Runs after every change of the text, typed or rolled. */
  readonly onChange: () => void;
  /** Runs on Enter in the field. */
  readonly onEnter: () => void;
}

export class SeedLine {
  private readonly input: HTMLInputElement;

  /** Builds the labelled field and the dice in `parent`; their words follow `texts`' language. */
  public constructor(parent: HTMLElement, texts: TextScope, options: SeedLineOptions) {
    const label = parent.appendChild(document.createElement('label'));
    label.className = 'seed-line';
    label.innerHTML = iconSvg('map');
    texts.bind(label.appendChild(document.createElement('span')), (m) => m.menu.mapSeed);
    const input = (this.input = label.appendChild(document.createElement('input')));
    input.inputMode = 'numeric';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.value = options.text;
    input.readOnly = options.locked === true;
    input.addEventListener('input', options.onChange);
    input.addEventListener('keydown', (event) => {
      if ((event as KeyboardEvent).key !== 'Enter') return;
      event.preventDefault();
      options.onEnter();
    });
    const dice = parent.appendChild(document.createElement('button'));
    dice.type = 'button';
    dice.className = 'dice';
    dice.disabled = options.locked === true;
    dice.innerHTML = iconSvg('dice');
    texts.bindAttribute(dice, 'aria-label', (m) => m.menu.rollSeed);
    texts.bindAttribute(dice, 'title', (m) => m.menu.rollSeed);
    dice.addEventListener('click', () => {
      input.value = String(options.randomSeed());
      options.onChange();
    });
  }

  /** The text in the field, a valid seed or not. */
  public get text(): string {
    return this.input.value;
  }

  /** Shows `text` in the field, without `onChange`. */
  public show(text: string): void {
    this.input.value = text;
  }

  /** Marks the field as wrong or right. */
  public setInvalid(invalid: boolean): void {
    this.input.classList.toggle('invalid', invalid);
  }

  /** Puts the keyboard focus in the field. */
  public focus(): void {
    this.input.focus();
  }
}
