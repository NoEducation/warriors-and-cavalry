// HTML overlay: game clock, raid line, seed, hovered tile, FPS, a message line and a "New map" button; and the
// defeat banner across the screen.
import { formatGameTime, type GameTime } from '../sim/game-time';
import type { TileCoord } from '../sim/tile-coord';

/** What the HUD shows about the hovered tile. */
export interface HudTileInfo extends TileCoord {
  readonly name: string;
  readonly height: number;
  /** Name of the object standing on the tile, if any. */
  readonly objectName?: string;
  /** What that object is doing, e.g. `working` for a production building; shown after its name. */
  readonly objectState?: string;
}

export class Hud {
  private readonly clockLine: HTMLDivElement;
  private readonly raidLine: HTMLDivElement;
  private readonly banner: HTMLDivElement;
  private readonly seedLine: HTMLDivElement;
  private readonly tileLine: HTMLDivElement;
  private readonly fpsLine: HTMLDivElement;
  private readonly messageLine: HTMLDivElement;
  private messageTimer: ReturnType<typeof setTimeout> | null = null;
  /** True while the message line shows a `setLiveMessage` text rather than a timed message. */
  private liveMessage = false;

  /** Builds the HUD inside `root`; `onNewMap` runs when the player clicks "New map". */
  public constructor(
    private readonly root: HTMLElement,
    onNewMap: () => void,
  ) {
    this.clockLine = this.addLine();
    this.raidLine = this.addLine();
    this.raidLine.className = 'raid';
    this.banner = (root.parentElement ?? root).appendChild(document.createElement('div'));
    this.banner.className = 'defeat-banner';
    this.banner.hidden = true;
    this.seedLine = this.addLine();
    this.tileLine = this.addLine();
    this.fpsLine = this.addLine();
    this.messageLine = this.addLine();

    const button = root.appendChild(document.createElement('button'));
    button.type = 'button';
    button.textContent = 'New map';
    button.addEventListener('click', () => {
      // Drop focus so Space/Enter while moving the camera does not press the button again.
      button.blur();
      onNewMap();
    });

    this.tileLine.textContent = 'Tile: —';
    this.fpsLine.textContent = 'FPS: —';
  }

  /**
   * Shows the game clock, e.g. `Day 1 · 06:00`, followed by ` · Paused` when paused or the speed (` · 2×`) when not
   * at 1×. Cheap to call every frame: the DOM changes only when the text does.
   */
  public setClock(time: GameTime, paused: boolean, speed: number): void {
    let text = formatGameTime(time);
    if (paused) text += ' · Paused';
    else if (speed !== 1) text += ` · ${speed}×`;
    if (this.clockLine.textContent !== text) this.clockLine.textContent = text;
  }

  /**
   * Shows the raid line (`Raiders in 2:31`, `Raid! 3 raiders`; '' hides it) and, with `banner` text, the defeat banner
   * (null hides it). Cheap to call every frame: the DOM changes only when the text does.
   */
  public setRaid(line: string, banner: string | null, kind: 'victory' | 'defeat' = 'defeat'): void {
    if (this.raidLine.textContent !== line) this.raidLine.textContent = line;
    this.raidLine.classList.toggle('active', line.startsWith('Raid!'));
    if (this.banner.textContent !== (banner ?? '')) this.banner.textContent = banner ?? '';
    this.banner.hidden = banner === null;
    this.banner.classList.toggle('victory-banner', kind === 'victory');
  }

  /** Sets the clock line's hover text, e.g. why pause and speed do nothing; '' removes it. */
  public setClockHint(text: string): void {
    this.clockLine.title = text;
  }

  /** Shows the seed of the current map. Call after each map load. */
  public setSeed(seed: number): void {
    this.seedLine.textContent = `Seed: ${seed}`;
  }

  /** Shows the hovered tile, or a dash for null. Cheap to call every frame. */
  public setTile(info: HudTileInfo | null): void {
    // Called every frame: only touch the DOM when the text changes.
    let text = 'Tile: —';
    if (info) {
      text = `Tile: ${info.tx}, ${info.ty} ${info.name} h=${info.height.toFixed(1)}`;
      if (info.objectName) text += ` — ${info.objectName}`;
      if (info.objectName && info.objectState) text += ` — ${info.objectState}`;
    }
    if (this.tileLine.textContent !== text) this.tileLine.textContent = text;
  }

  /** Shows `text` on a message line for `seconds`, replacing any message still shown. Call for player feedback. */
  public showMessage(text: string, seconds: number): void {
    if (this.messageTimer !== null) clearTimeout(this.messageTimer);
    this.liveMessage = false;
    this.messageLine.textContent = text;
    this.messageTimer = setTimeout(() => {
      this.messageLine.textContent = '';
      this.messageTimer = null;
    }, seconds * 1000);
  }

  /**
   * Shows `text` on the message line until it changes, e.g. the cost of a wall drag; null clears the line unless a
   * timed message has replaced the text since. Cheap to call every frame: the DOM changes only when the text does.
   */
  public setLiveMessage(text: string | null): void {
    if (text === null) {
      if (this.liveMessage) this.messageLine.textContent = '';
      this.liveMessage = false;
      return;
    }
    if (this.messageTimer !== null) clearTimeout(this.messageTimer);
    this.messageTimer = null;
    this.liveMessage = true;
    if (this.messageLine.textContent !== text) this.messageLine.textContent = text;
  }

  /** Shows the frame rate, rounded. Call a few times per second. */
  public setFps(fps: number): void {
    this.fpsLine.textContent = `FPS: ${Math.round(fps)}`;
  }

  private addLine(): HTMLDivElement {
    return this.root.appendChild(document.createElement('div'));
  }
}
