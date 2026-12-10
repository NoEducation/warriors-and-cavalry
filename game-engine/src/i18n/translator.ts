// The page's current language and its messages; tells widgets when the player picks another language.
import type { Language } from './language';
import { type Messages, messagesFor } from './messages';
import { TextScope } from './text-scope';

export class Translator {
  private current: Language;
  private readonly listeners = new Set<(language: Language) => void>();

  /** A translator speaking `language` until `setLanguage`. Make one per page. */
  public constructor(language: Language) {
    this.current = language;
  }

  /** The language the game speaks now. */
  public get language(): Language {
    return this.current;
  }

  /** The current language's messages. */
  public get messages(): Messages {
    return messagesFor(this.current);
  }

  /** Speaks `language` from now on and tells every listener; does nothing when it is already the language. */
  public setLanguage(language: Language): void {
    if (language === this.current) return;
    this.current = language;
    for (const listener of [...this.listeners]) listener(language);
  }

  /** Calls `listener` after every change of language; returns the call that stops it. */
  public onChange(listener: (language: Language) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** A new set of bindings for one widget; the widget disposes it when it is taken off the screen. */
  public scope(): TextScope {
    return new TextScope(this);
  }
}
