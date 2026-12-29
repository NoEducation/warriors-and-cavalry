// The lobby's map: a chart of the land with a shield on every castle site, coloured as the player who starts there will
// be, or empty when nobody does. Pressing a site reports it.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { GameMap } from '../sim/game-map';
import type { HomeArea } from '../sim/home-area';
import { MINIMAP_MARKS } from './minimap-colors';
import { paintRelief } from './minimap-terrain';
import type { SeatLine } from './seat-line';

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

export class SeatMap {
  private readonly root: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly note: HTMLDivElement;
  private marks: SiteMark[] = [];

  /**
   * Builds the map in `parent`, empty until `show`; pressing a castle site calls `onSite` with its slot. With
   * `freeOnly`, the sites of players other than the selected one are shut.
   */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    private readonly onSite: (slot: number) => void,
    private readonly freeOnly = false,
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

  /** Shows who of `lines` starts where, the player of line `selected` marked. */
  public update(lines: readonly SeatLine[], selected: number): void {
    for (const { area, button, who, team } of this.marks) {
      const row = lines.findIndex((line) => line.seat?.slot === area.slot);
      const line = lines[row];
      const seat = line?.seat;
      button.dataset.taken = String(row >= 0);
      button.disabled = this.root.dataset.state === 'waiting' || (this.freeOnly && row >= 0 && row !== selected);
      button.setAttribute('aria-pressed', String(row === selected));
      if (!seat) {
        this.texts.bind(who, () => '');
        this.texts.bind(team, (m) => m.menu.lobby.free);
        this.texts.bindAttribute(button, 'title', (m) => m.menu.lobby.free);
        this.texts.bindAttribute(button, 'aria-label', (m) => m.menu.lobby.siteOf(area.slot + 1, m.menu.lobby.free));
        continue;
      }
      this.texts.bind(who, () => line.mark);
      this.texts.bind(team, (m) => m.menu.lobby.teamOf(seat.team));
      this.texts.bindAttribute(button, 'aria-label', (m) => m.menu.lobby.siteOf(area.slot + 1, `${line.name(m)}, ${m.menu.lobby.teamOf(seat.team)}`));
      this.texts.bindAttribute(button, 'title', line.name);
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
