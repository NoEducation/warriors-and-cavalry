// Keeps the page in step with the player's language: `<html lang>`, the tab title, and the choice saved for next time.
import { LANGUAGE_STORAGE_KEY } from '../i18n/language';
import type { Translator } from '../i18n/translator';

/** The parts of the page that follow the language: the document root, its title and the browser's storage (null when blocked). */
export interface LanguagePage {
  readonly root: { lang: string };
  title: string;
  readonly storage: Pick<Storage, 'setItem'> | null;
}

/**
 * Sets the page's language and title from `translator` now, and again after every change, saving each chosen
 * language. Call once at start-up, before the first widget is built.
 */
export function followPageLanguage(translator: Translator, page: LanguagePage): void {
  const apply = (): void => {
    page.root.lang = translator.language;
    page.title = translator.messages.menu.title;
  };
  apply();
  translator.onChange((language) => {
    apply();
    try {
      page.storage?.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Storage can be full or switched off; the choice then lasts until the page closes.
    }
  });
}

/** The language saved by an earlier visit, or null when there is none or the browser refuses to say. */
export function savedLanguage(storage: Pick<Storage, 'getItem'> | null): string | null {
  try {
    return storage?.getItem(LANGUAGE_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

/**
 * The browser's storage as `read` gives it (`() => localStorage`), or null when the browser blocks site data: then
 * even reading `localStorage` throws. Call once at start-up.
 */
export function pageStorage(read: () => Storage): Storage | null {
  try {
    return read();
  } catch {
    return null;
  }
}
