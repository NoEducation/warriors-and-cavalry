// The lobby's map: a chart of the land with a shield on every castle site, coloured as the player who starts there will
// be, or empty when nobody does. Pressing a site reports it.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { GameMap } from '../sim/game-map';
import type { HomeArea } from '../sim/home-area';
import { MINIMAP_MARKS } from './minimap-colors';
import { paintRelief } from './minimap-terrain';
import type { SeatPlan } from './seat-plan';

/** A map to draw: its ground, the tiles trees stand on (`ty * width + tx`) and its castle sites. */
export interface MapChart {
  readonly map: GameMap;
  readonly treeTiles: Uint32Array;
  readonly homeAreas: readonly HomeArea[];
}

/** One castle site's button and the words in it. */
interface SiteMark {
  readonly area: HomeArea;
  readonly button: HTMLButtonElement;
  readonly who: HTMLElement;
  readonly team: HTMLElement;
}

/** The name of the player in `row` of a lobby. */
export function rowName(row: number): TextPick {
  return row === 0 ? (m) => m.menu.lobby.you : (m) => m.menu.lobby.computer(row);
}

export class SeatMap {
  private readonly root: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly note: HTMLDivElement;
  private marks: SiteMark[] = [];

  /** Builds the map in `parent`, empty until `show`; pressing a castle site calls `onSite` with its slot. */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    private readonly onSite: (slot: number) => void,
  ) {
    this.root = parent.appendChild(document.createElement('div'));
    this.root.className = 'seat-map';
    this.root.setAttribute('role', 'group');
    texts.bindAttribute(this.root, 'aria-label', (m) => m.menu.lobby.map);
    this.canvas = this.root.appendChild(document.createElement('canvas'));
    this.note = this.root.appendChild(document.createElement('div'));
    this.note.className = 'note';
    this.wait((m) => m.menu.lobby.drawing);
  }

  /** Dims the map under `text` and stops its sites being pressed. Call while another map is made, or when it failed. */
  public wait(text: TextPick): void {
    this.root.dataset.state = 'waiting';
    this.texts.bind(this.note, text);
    for (const { button } of this.marks) button.disabled = true;
  }

  /** Draws `chart` and its castle sites; call `update` after it. */
  public show(chart: MapChart): void {
    this.root.dataset.state = 'ready';
    this.texts.bind(this.note, () => '');
    this.draw(chart);
    for (const { button, who, team } of this.marks) {
      for (const element of [button, who, team]) this.texts.unbind(element);
      button.remove();
    }
    this.marks = chart.homeAreas.map((area) => this.mark(area, chart.map));
  }

  /** Shows who starts where in `plan`, the player of row `selected` marked. */
  public update(plan: SeatPlan, selected: number): void {
    for (const { area, button, who, team } of this.marks) {
      const row = plan.rowOn(area.slot);
      const seat = row === null ? null : plan.at(row);
      button.dataset.taken = String(seat !== null);
      button.setAttribute('aria-pressed', String(row === selected));
      if (row === null || !seat) {
        this.texts.bind(who, () => '');
        this.texts.bind(team, (m) => m.menu.lobby.free);
        this.texts.bindAttribute(button, 'aria-label', (m) => m.menu.lobby.siteOf(area.slot + 1, m.menu.lobby.free));
        continue;
      }
      this.texts.bind(who, row === 0 ? () => '★' : () => String(row));
      this.texts.bind(team, (m) => m.menu.lobby.teamOf(seat.team));
      this.texts.bindAttribute(button, 'aria-label', (m) =>
        m.menu.lobby.siteOf(area.slot + 1, `${rowName(row)(m)}, ${m.menu.lobby.teamOf(seat.team)}`));
    }
  }

  private mark(area: HomeArea, map: GameMap): SiteMark {
    const button = this.root.appendChild(document.createElement('button'));
    button.type = 'button';
    button.className = 'site';
    button.style.setProperty('--slot', MINIMAP_MARKS.slots[area.slot]);
    button.style.setProperty('left', `${((area.cx + 0.5) / map.width) * 100}%`);
    button.style.setProperty('top', `${((area.cy + 0.5) / map.height) * 100}%`);
    button.addEventListener('click', () => this.onSite(area.slot));
    const who = button.appendChild(document.createElement('b'));
    const team = button.appendChild(document.createElement('small'));
    return { area, button, who, team };
  }

  private draw({ map, treeTiles }: MapChart): void {
    this.canvas.width = map.width;
    this.canvas.height = map.height;
    const context = this.canvas.getContext('2d');
    if (!context) return;
    const ground = context.createImageData(map.width, map.height);
    paintRelief(map, ground.data);
    context.putImageData(ground, 0, 0);
    context.fillStyle = MINIMAP_MARKS.forest;
    for (const tile of treeTiles) context.fillRect(tile % map.width, Math.floor(tile / map.width), 1, 1);
  }
}
