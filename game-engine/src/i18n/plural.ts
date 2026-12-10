// Counted words and numbers in each language. Polish has three forms of a counted word: 1 drzewo, 2 drzewa, 5 drzew.
import { Language } from './language';

/** The forms of a counted word: `one` (1), `few` (Polish 2–4, 22–24 …; English never) and `many` (the rest). */
export interface PluralForms {
  readonly one: string;
  /** Used only by Polish; `many` stands in when it is missing. */
  readonly few?: string;
  readonly many: string;
}

const RULES: Readonly<Record<Language, Intl.PluralRules>> = {
  en: new Intl.PluralRules(Language.En),
  pl: new Intl.PluralRules(Language.Pl),
};

const NUMBERS: Readonly<Record<Language, Intl.NumberFormat>> = {
  en: new Intl.NumberFormat(Language.En),
  pl: new Intl.NumberFormat(Language.Pl),
};

/** The form of a counted word that goes with `count` in `language`. */
export function plural(language: Language, count: number, forms: PluralForms): string {
  const category = RULES[language].select(count);
  if (category === 'one') return forms.one;
  if (category === 'few') return forms.few ?? forms.many;
  return forms.many;
}

/** `value` written the way `language` writes numbers, with its thousands separator. */
export function formatNumber(language: Language, value: number): string {
  return NUMBERS[language].format(value);
}
