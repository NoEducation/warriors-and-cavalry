// Whom a soldier beats and who beats it, as two rows of portraits. The box keeps one size, so nothing moves under the
// cursor as it goes from card to card.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import { strongAgainst, weakAgainst } from '../sim/matchups';
import { isSiege, UNIT_KIND_LIST, type UnitKind } from '../sim/unit-kind';
import { iconSvg, UNIT_ICONS } from './icons';

export class MatchupBox {
  private readonly root: HTMLDivElement;
  private readonly hint: HTMLDivElement;
  /** Each soldier's two rows, built once and hidden until it is pointed at. */
  private readonly pages = new Map<UnitKind, HTMLDivElement>();

  /** Builds the box inside `parent`, asking the player to point at a soldier; its words are bound in `texts`. */
  public constructor(parent: HTMLElement, private readonly texts: TextScope) {
    this.root = this.add(parent, 'matchup-box');
    this.hint = this.add(this.root, 'hint');
    texts.bind(this.hint, (m) => m.panel.matchupHint);
    for (const kind of UNIT_KIND_LIST) {
      if (isSiege(kind)) continue;
      const page = this.add(this.root, 'matchup');
      page.hidden = true;
      this.addLine(page, 'strong', (m) => m.panel.strongAgainst, strongAgainst(kind));
      this.addLine(page, 'weak', (m) => m.panel.weakAgainst, weakAgainst(kind));
      this.pages.set(kind, page);
    }
  }

  /** Shows or hides the whole box; only a Barracks has it. Cheap to call every frame. */
  public setShown(shown: boolean): void {
    this.root.hidden = !shown;
  }

  /** Shows the matchups of `kind`, which stay until another soldier is shown. A siege engine changes nothing. */
  public show(kind: UnitKind): void {
    if (!this.pages.has(kind)) return;
    this.hint.hidden = true;
    for (const [each, page] of this.pages) page.hidden = each !== kind;
  }

  private addLine(page: HTMLElement, className: string, label: TextPick, kinds: readonly UnitKind[]): void {
    const line = this.add(page, `line ${className}`);
    this.texts.bind(line.appendChild(document.createElement('span')), label);
    for (const kind of kinds) {
      const portrait = line.appendChild(document.createElement('span'));
      portrait.innerHTML = iconSvg(UNIT_ICONS[kind]);
      portrait.setAttribute('role', 'img');
      this.texts.bindAttribute(portrait, 'aria-label', (m) => m.names.units[kind]);
      this.texts.bindAttribute(portrait, 'title', (m) => m.names.units[kind]);
    }
  }

  private add(parent: HTMLElement, className: string): HTMLDivElement {
    const element = parent.appendChild(document.createElement('div'));
    element.className = className;
    return element;
  }
}
