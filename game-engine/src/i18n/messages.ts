// Every text the game shows the player, in each language. English is the shape: the Polish messages are typed with
// it, so a missing, extra or misspelt Polish entry fails the build.
import type { Language } from './language';
import { actions as enActions } from './en/actions';
import { build as enBuild } from './en/build';
import { failures as enFailures } from './en/failures';
import { hud as enHud } from './en/hud';
import { lobby as enLobby } from './en/lobby';
import { match as enMatch } from './en/match';
import { menu as enMenu } from './en/menu';
import { names as enNames } from './en/names';
import { panel as enPanel } from './en/panel';
import { technology as enTechnology } from './en/technology';
import { actions as plActions } from './pl/actions';
import { build as plBuild } from './pl/build';
import { failures as plFailures } from './pl/failures';
import { hud as plHud } from './pl/hud';
import { lobby as plLobby } from './pl/lobby';
import { match as plMatch } from './pl/match';
import { menu as plMenu } from './pl/menu';
import { names as plNames } from './pl/names';
import { panel as plPanel } from './pl/panel';
import { technology as plTechnology } from './pl/technology';

/** The English messages: the source of truth for what text exists. */
export const EN = { menu: enMenu, names: enNames, hud: enHud, failures: enFailures, build: enBuild, panel: enPanel, lobby: enLobby, match: enMatch, technology: enTechnology, actions: enActions };

/** All the text of one language, read as properties (`m.menu.start`). */
export type Messages = typeof EN;

/** The Polish messages. */
export const PL: Messages = { menu: plMenu, names: plNames, hud: plHud, failures: plFailures, build: plBuild, panel: plPanel, lobby: plLobby, match: plMatch, technology: plTechnology, actions: plActions };

/** Picks one text out of the messages; a widget keeps it to show the text again in another language. */
export type TextPick = (m: Messages) => string;

/** The messages of `language`. */
export function messagesFor(language: Language): Messages {
  return language === 'pl' ? PL : EN;
}
