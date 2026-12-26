// The menu of admin mode: unlimited or added resources, soldiers to place on the map, technologies and the fog.
// A developer aid, so its own words are English only; units and resources are named in the player's language.
import type { TextScope } from '../i18n/text-scope';
import type { Owner } from '../sim/owner';
import { RESOURCE_KINDS, type ResourceKind } from '../sim/resource-kind';
import { UNIT_KIND_LIST, UnitKind } from '../sim/unit-kind';
import { iconSvg, RESOURCE_ICONS, UNIT_ICONS } from './icons';

/** How many soldiers one click may place. */
export const PLACE_COUNTS = Object.freeze([1, 5, 10, 25] as const);
export type PlaceCount = (typeof PLACE_COUNTS)[number];

/** Someone soldiers can be placed for. */
export interface AdminSide {
  readonly owner: Owner;
  readonly name: string;
}

/** What the menu shows. */
export interface AdminState {
  readonly unlimited: boolean;
  readonly owner: Owner;
  readonly count: PlaceCount;
  /** The kind the next click on the map places; null for none. */
  readonly unitKind: UnitKind | null;
  readonly allResearched: boolean;
  readonly mapShown: boolean;
}

/** What the menu's buttons do. */
export interface AdminHandlers {
  readonly onUnlimited: () => void;
  readonly onGrant: (kinds: readonly ResourceKind[]) => void;
  readonly onSide: (owner: Owner) => void;
  readonly onCount: (count: PlaceCount) => void;
  readonly onUnit: (kind: UnitKind) => void;
  readonly onFinishResearch: () => void;
  readonly onShowMap: () => void;
  readonly onClose: () => void;
}

export class AdminPanel {
  private readonly root: HTMLElement;
  private readonly unlimited: HTMLButtonElement;
  private readonly grants: HTMLButtonElement[] = [];
  private readonly sideRow: HTMLElement;
  private sides: readonly (readonly [Owner, HTMLButtonElement])[] = [];
  private readonly counts: readonly (readonly [PlaceCount, HTMLButtonElement])[];
  private readonly units: readonly (readonly [UnitKind, HTMLButtonElement])[];
  private readonly research: HTMLButtonElement;
  private readonly map: HTMLButtonElement;

  /** Builds the hidden menu inside `parent`, its unit and resource names bound in `texts`. Create once at setup. */
  public constructor(parent: HTMLElement, texts: TextScope, private readonly handlers: AdminHandlers) {
    this.root = parent.appendChild(document.createElement('section'));
    this.root.className = 'admin-panel panel';
    this.root.hidden = true;
    this.root.setAttribute('aria-label', 'Admin');
    const title = this.row('title', this.root);
    title.appendChild(document.createElement('span')).textContent = 'Admin';
    this.button(title, '✕', handlers.onClose).setAttribute('aria-label', 'Close');

    this.unlimited = this.button(this.root, 'Unlimited resources', handlers.onUnlimited);
    const grants = this.row('grants', this.root);
    for (const kind of RESOURCE_KINDS) {
      const button = this.button(grants, '+100', () => handlers.onGrant([kind]));
      button.insertAdjacentHTML('afterbegin', iconSvg(RESOURCE_ICONS[kind]));
      texts.bindAttribute(button, 'title', (m) => m.names.resources[kind]);
      this.grants.push(button);
    }
    this.grants.push(this.button(this.root, '+100 of everything', () => handlers.onGrant(RESOURCE_KINDS)));

    this.row('heading', this.root).textContent = 'Place soldiers';
    this.sideRow = this.row('choices', this.root);
    const counts = this.row('choices', this.root);
    this.counts = PLACE_COUNTS.map((count) => [count, this.button(counts, `×${count}`, () => handlers.onCount(count))] as const);
    const units = this.row('units', this.root);
    this.units = [...UNIT_KIND_LIST, UnitKind.Berserker].map((kind) => {
      const button = this.button(units, '', () => handlers.onUnit(kind));
      button.insertAdjacentHTML('afterbegin', iconSvg(UNIT_ICONS[kind]));
      texts.bind(button.appendChild(document.createElement('span')), (m) => m.names.units[kind]);
      return [kind, button] as const;
    });
    this.row('hint', this.root).textContent = 'Click the map · right click or Esc stops';

    this.row('heading', this.root).textContent = 'World';
    const world = this.row('choices', this.root);
    this.research = this.button(world, 'All technologies', handlers.onFinishResearch);
    this.map = this.button(world, 'Show the map', handlers.onShowMap);
  }

  /** True while the menu is shown. */
  public get open(): boolean {
    return !this.root.hidden;
  }

  /** Shows or hides the menu. */
  public setOpen(open: boolean): void {
    this.root.hidden = !open;
  }

  /** Offers `sides` to place soldiers for. Call when the menu opens or the sides change. */
  public setSides(sides: readonly AdminSide[]): void {
    this.sideRow.replaceChildren();
    this.sides = sides.map(({ owner, name }) => [owner, this.button(this.sideRow, name, () => this.handlers.onSide(owner))] as const);
  }

  /** Shows `state`. Cheap; call every frame while the menu is open. */
  public update(state: AdminState): void {
    this.press(this.unlimited, state.unlimited);
    for (const button of this.grants) this.enable(button, !state.unlimited);
    for (const [owner, button] of this.sides) this.press(button, owner === state.owner);
    for (const [count, button] of this.counts) this.press(button, count === state.count);
    for (const [kind, button] of this.units) this.press(button, kind === state.unitKind);
    this.enable(this.research, !state.allResearched);
    this.enable(this.map, !state.mapShown);
  }

  private press(button: HTMLButtonElement, pressed: boolean): void {
    const value = String(pressed);
    if (button.getAttribute('aria-pressed') !== value) button.setAttribute('aria-pressed', value);
  }

  private enable(button: HTMLButtonElement, enabled: boolean): void {
    if (button.disabled === enabled) button.disabled = !enabled;
  }

  private row(className: string, parent: HTMLElement): HTMLElement {
    const row = parent.appendChild(document.createElement('div'));
    row.className = className;
    return row;
  }

  private button(parent: HTMLElement, text: string, onClick: () => void): HTMLButtonElement {
    const button = parent.appendChild(document.createElement('button'));
    button.type = 'button';
    button.textContent = text;
    button.addEventListener('click', () => {
      // Drop focus so Space or Enter later does not press the button again.
      button.blur();
      onClick();
    });
    return button;
  }
}
