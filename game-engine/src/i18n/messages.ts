// Every text the game shows the player, in each language. English is the shape: the Polish messages are typed with
// it, so a missing, extra or misspelt Polish entry fails the build.
import type { Language } from './language';
import { menu as enMenu } from './en/menu';
import { menu as plMenu } from './pl/menu';

/** The English messages: the source of truth for what text exists. */
export const EN = { menu: enMenu };

/** All the text of one language, read as properties (`m.menu.start`). */
export type Messages = typeof EN;

/** The Polish messages. */
export const PL: Messages = { menu: plMenu };

/** Picks one text out of the messages; a widget keeps it to show the text again in another language. */
export type TextPick = (m: Messages) => string;

/** The messages of `language`. */
export function messagesFor(language: Language): Messages {
  return language === 'pl' ? PL : EN;
}
