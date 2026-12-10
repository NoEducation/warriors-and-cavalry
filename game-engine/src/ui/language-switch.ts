// The start screen's language switch: one radio button per language, each named in its own language.
import { type Language, LANGUAGE_NAMES, LANGUAGES } from '../i18n/language';
import type { TextScope } from '../i18n/text-scope';

/** The language the menu opens in, and what choosing another one does. */
export interface LanguageChoice {
  readonly current: Language;
  readonly choose: (language: Language) => void;
}

export class LanguageSwitch {
  /** The switch's fieldset, for the menu to place. */
  public readonly element: HTMLFieldSetElement;

  /** Builds the switch with `choice.current` checked; its accessible name follows `texts`' language. */
  public constructor(choice: LanguageChoice, texts: TextScope) {
    this.element = document.createElement('fieldset');
    this.element.className = 'language';
    texts.bindAttribute(this.element, 'aria-label', (m) => m.menu.language);
    const list = this.element.appendChild(document.createElement('div'));
    list.className = 'choices';
    for (const language of LANGUAGES) {
      const label = list.appendChild(document.createElement('label'));
      const radio = label.appendChild(document.createElement('input'));
      radio.type = 'radio';
      radio.name = 'language';
      radio.value = language;
      radio.checked = language === choice.current;
      radio.addEventListener('change', () => choice.choose(language));
      // A language's own name is the same in every language, so it is set once and never bound.
      label.appendChild(document.createElement('span')).textContent = LANGUAGE_NAMES[language];
    }
  }
}
