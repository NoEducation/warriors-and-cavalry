// Who plays in a match of three or more: a line per player under the minimap, in their colour, with allies marked and
// fallen castles struck out. With one rival there is nothing to tell apart, so it stays hidden.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { World } from '../sim/world';
import { MINIMAP_MARKS } from './minimap-colors';

/** The fewest players the roster is shown for. */
const LEAST_PLAYERS = 3;

export class MatchRoster {
  private readonly list: HTMLUListElement;
  private lines = new Map<number, HTMLLIElement>();
  /** The bound parts of the lines, to unbind when another match is shown. */
  private words: HTMLElement[] = [];
  /** The fallen slots shown, as one string; null forces a refresh. */
  private shownOut: string | null = null;

  /** Builds the hidden roster in `parent`, its words following `texts`' language. */
  public constructor(parent: HTMLElement, private readonly texts: TextScope) {
    this.list = parent.appendChild(document.createElement('ul'));
    this.list.className = 'panel match-roster';
    this.list.hidden = true;
    texts.bindAttribute(this.list, 'aria-label', (m) => m.menu.lobby.players);
  }

  /** Lists the players of `world`, each called `nameOf` their slot. Call when a world is shown. */
  public showWorld(world: World, nameOf: (slot: number) => TextPick): void {
    for (const part of this.words) this.texts.unbind(part);
    for (const line of this.lines.values()) line.remove();
    this.words = [];
    this.lines = new Map();
    this.shownOut = null;
    this.list.hidden = !world.isWar || world.players.length < LEAST_PLAYERS;
    if (this.list.hidden) return;
    for (const slot of world.players) {
      const line = this.list.appendChild(document.createElement('li'));
      line.style.setProperty('--slot', MINIMAP_MARKS.slots[slot]);
      this.word(line, 'span', slot === world.homeSlot ? (m) => m.menu.lobby.you : nameOf(slot));
      if (slot !== world.homeSlot && world.allied(slot, world.homeSlot)) this.word(line, 'em', (m) => m.hud.ally);
      this.lines.set(slot, line);
    }
    this.update(world);
  }

  /** Strikes out the players whose castle has fallen. Cheap: the page changes only when somebody falls. */
  public update(world: World): void {
    if (this.list.hidden) return;
    const { out } = world.outcome;
    const key = out.join();
    if (key === this.shownOut) return;
    this.shownOut = key;
    for (const [slot, line] of this.lines) line.dataset.out = String(out.includes(slot));
  }

  private word(line: HTMLElement, tag: 'span' | 'em', text: TextPick): void {
    const part = line.appendChild(document.createElement(tag));
    this.texts.bind(part, text);
    this.words.push(part);
  }
}
