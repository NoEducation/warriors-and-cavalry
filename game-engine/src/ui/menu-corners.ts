// The start screen's corner zones around the menu: the game's name top left, the player top right and the chronicle
// bottom right. Their words are bound in the menu's TextScope.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import { iconSvg } from './icons';
import { type LanguageChoice, LanguageSwitch } from './language-switch';
import { type SoundChoice, SoundControl } from './sound-control';

/** A `tag` element of class `className` inside `parent`, showing `text` when given. */
function part<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  className: string,
  texts: TextScope,
  text?: TextPick,
): HTMLElementTagNameMap[K] {
  const element = parent.appendChild(document.createElement(tag));
  element.className = className;
  if (text) texts.bind(element, text);
  return element;
}

/** The game's name in two lines under a gold ornament (drawn by CSS). */
export function menuTitle(texts: TextScope): HTMLElement {
  const header = document.createElement('header');
  header.className = 'menu-title';
  part(header, 'div', 'ornament', texts).setAttribute('aria-hidden', 'true');
  const h1 = part(header, 'h1', 'name', texts);
  part(h1, 'span', 'lead', texts, (m) => m.menu.titleLead);
  part(h1, 'span', 'tail', texts, (m) => m.menu.titleTail);
  return header;
}

/** The player: a crest, `playerName`, the guest line, the language switch for `language` and the sound control. */
export function menuPlayer(playerName: TextPick, language: LanguageChoice, sound: SoundChoice, texts: TextScope): HTMLElement {
  const section = document.createElement('section');
  section.className = 'menu-player plaque';
  part(section, 'span', 'crest', texts).innerHTML = iconSvg('crest');
  const who = part(section, 'div', 'who', texts);
  part(who, 'div', 'player-name', texts, playerName);
  part(who, 'div', 'guest', texts, (m) => m.menu.guest);
  section.appendChild(new LanguageSwitch(language, texts).element);
  section.appendChild(new SoundControl(sound, texts).element);
  return section;
}

/** The chronicle: its title, the version and the latest change, then `status` (the server status line). */
export function menuChronicle(status: HTMLElement, texts: TextScope): HTMLElement {
  const aside = document.createElement('aside');
  aside.className = 'menu-chronicle plaque';
  part(aside, 'div', 'chronicle-title', texts, (m) => m.menu.chronicle.title);
  part(aside, 'div', 'version', texts, (m) => m.menu.chronicle.version);
  part(aside, 'div', 'latest', texts, (m) => m.menu.chronicle.latest);
  aside.appendChild(status);
  return aside;
}
