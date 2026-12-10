// The languages the game is written in, and which one a player gets: the one they chose before, else their browser's.

/** Every language the game speaks. */
export const Language = { En: 'en', Pl: 'pl' } as const;
export type Language = (typeof Language)[keyof typeof Language];

/** The languages in the order the start menu offers them. */
export const LANGUAGES: readonly Language[] = Object.freeze([Language.En, Language.Pl]);

/** Each language named in itself, so a player who picked the wrong one can still find their own. Never translated. */
export const LANGUAGE_NAMES: Readonly<Record<Language, string>> = Object.freeze({ en: 'English', pl: 'Polski' });

/** The `localStorage` key that remembers the player's language between visits. */
export const LANGUAGE_STORAGE_KEY = 'wac.language';

/**
 * The language to start in: `stored` (the saved choice) when it names a language, else the browser's language
 * (`navigator.language`, read by its first two letters) when the game speaks it, else English.
 */
export function chooseLanguage(stored: string | null, browser: string): Language {
  const saved = LANGUAGES.find((language) => language === stored?.toLowerCase());
  if (saved) return saved;
  const prefix = browser.slice(0, 2).toLowerCase();
  return LANGUAGES.find((language) => language === prefix) ?? Language.En;
}
