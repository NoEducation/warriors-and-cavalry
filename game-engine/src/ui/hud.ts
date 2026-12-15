import { type SoundChoice, SoundControl } from './sound-control';
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import { type GameTime, timeOfDayText } from '../sim/game-time';
import type { TileCoord } from '../sim/tile-coord';
import type { RaidLine } from './raid-text';

/** What the HUD shows about the hovered tile. */
export interface HudTileInfo extends TileCoord {
  readonly name: TextPick;
  readonly height: number;
  /** Name of the object standing on the tile, if any. */
  readonly objectName?: TextPick;
  /** What that object is doing, e.g. `working` for a production building; shown after its name. */
  readonly objectState?: TextPick;
}

/** An empty line: what a cleared line shows in every language. */
const NO_TEXT: TextPick = () => '';

export class Hud {
  private readonly clockLine: HTMLDivElement;
  private readonly raidLine: HTMLDivElement;
  private readonly banner: HTMLDivElement;
  private readonly inspector = document.createElement('div');
  private readonly seedLine: HTMLDivElement;
  private readonly tileLine: HTMLDivElement;
  private readonly fpsLine: HTMLDivElement;
  private readonly messageLine: HTMLDivElement;
  private messageTimer: ReturnType<typeof setTimeout> | null = null;
  /** True while the message line shows a `setLiveMessage` text rather than a timed message. */
  private liveMessage = false;

  /**
   * Builds the HUD inside `root` with its text bound in `texts`; `onNewMap` runs when the player clicks "New map", and
   * `sound` drives the sound control beside it.
   */
  public constructor(
    private readonly root: HTMLElement,
    private readonly texts: TextScope,
    onNewMap: (() => void) | null,
    sound: SoundChoice,
  ) {
    root.className = 'panel';
    this.clockLine = this.addLine();
    this.raidLine = this.addLine();
    this.raidLine.className = 'raid';
    this.banner = (root.parentElement ?? root).appendChild(document.createElement('div'));
    this.banner.className = 'defeat-banner';
    this.banner.hidden = true;
    this.messageLine = this.addLine();
    this.messageLine.className = 'feedback panel';
    this.messageLine.setAttribute('role', 'status');
    this.inspector.className = 'diagnostics panel';
    this.inspector.hidden = true;
    this.seedLine = this.inspector.appendChild(document.createElement('div'));
    this.tileLine = this.inspector.appendChild(document.createElement('div'));
    this.fpsLine = this.inspector.appendChild(document.createElement('div'));
    if (onNewMap) {
      root.appendChild(this.inspector);
      const button = this.inspector.appendChild(document.createElement('button'));
      button.type = 'button';
      texts.bind(button, (m) => m.hud.newMap);
      button.addEventListener('click', () => {
        button.blur();
        onNewMap();
      });
    }
    root.appendChild(new SoundControl(sound, texts).element);

    texts.bind(this.tileLine, (m) => m.hud.tileNone);
    texts.bind(this.fpsLine, (m) => m.hud.fpsNone);
  }

  /** Toggle the inspector from the development console during a game. */
  public showDiagnostics(visible: boolean): void {
    this.inspector.hidden = !visible;
  }

  /**
   * Shows the game clock, e.g. `Day 1 · 06:00`, followed by ` · Paused` when paused or the speed (` · 2×`) when not
   * at 1×. Cheap to call every frame: the DOM changes only when the text does.
   */
  public setClock(time: GameTime, paused: boolean, speed: number): void {
    const timeOfDay = timeOfDayText(time);
    this.texts.bind(this.clockLine, (m) => {
      const clock = m.hud.clock(time.day, timeOfDay);
      if (paused) return `${clock} · ${m.hud.paused}`;
      return speed !== 1 ? `${clock} · ${speed}×` : clock;
    });
  }

  /**
   * Shows the raid line (`Raiders in 2:31`, `Raid! 3 raiders`; null hides it) and, with `banner` text, the defeat
   * banner (null hides it). Cheap to call every frame: the DOM changes only when the text does.
   */
  public setRaid(line: RaidLine | null, banner: TextPick | null, kind: 'victory' | 'defeat' = 'defeat'): void {
    this.texts.bind(this.raidLine, line?.text ?? NO_TEXT);
    this.raidLine.classList.toggle('active', line?.active ?? false);
    this.texts.bind(this.banner, banner ?? NO_TEXT);
    this.banner.hidden = banner === null;
    this.banner.classList.toggle('victory-banner', kind === 'victory');
  }

  /** Sets the clock line's hover text, e.g. why pause and speed do nothing. Call once, when it applies. */
  public setClockHint(text: TextPick): void {
    this.texts.bindAttribute(this.clockLine, 'title', text);
  }

  /** Shows the seed of the current map. Call after each map load. */
  public setSeed(seed: number): void {
    this.texts.bind(this.seedLine, (m) => m.hud.seed(seed));
  }

  /** Shows the hovered tile, or a dash for null. Cheap to call every frame. */
  public setTile(info: HudTileInfo | null): void {
    if (this.inspector.hidden) return;
    if (!info) return this.texts.bind(this.tileLine, (m) => m.hud.tileNone);
    const height = info.height.toFixed(1);
    const { objectName, objectState } = info;
    this.texts.bind(this.tileLine, (m) => {
      let text = m.hud.tile(info.tx, info.ty, info.name(m), height);
      if (objectName) text += ` — ${objectName(m)}`;
      if (objectName && objectState) text += ` — ${objectState(m)}`;
      return text;
    });
  }

  /** Shows `text` on a message line for `seconds`, replacing any message still shown. Call for player feedback. */
  public showMessage(text: TextPick, seconds: number, order = false): void {
    this.messageLine.classList.toggle('order-notice', order);
    if (this.messageTimer !== null) clearTimeout(this.messageTimer);
    this.liveMessage = false;
    this.texts.bind(this.messageLine, text);
    this.messageTimer = setTimeout(() => {
      this.messageLine.classList.remove('order-notice');
      this.texts.bind(this.messageLine, NO_TEXT);
      this.messageTimer = null;
    }, seconds * 1000);
  }

  /**
   * Shows `text` on the message line until it changes, e.g. the cost of a wall drag; null clears the line unless a
   * timed message has replaced the text since. Cheap to call every frame: the DOM changes only when the text does.
   */
  public setLiveMessage(text: TextPick | null): void {
    if (text === null) {
      if (this.liveMessage) this.texts.bind(this.messageLine, NO_TEXT);
      this.liveMessage = false;
      return;
    }
    if (this.messageTimer !== null) clearTimeout(this.messageTimer);
    this.messageTimer = null;
    this.messageLine.classList.remove('order-notice');
    this.liveMessage = true;
    this.texts.bind(this.messageLine, text);
  }

  /** Shows the frame rate, rounded. Call a few times per second. */
  public setFps(fps: number): void {
    const rounded = Math.round(fps);
    this.texts.bind(this.fpsLine, (m) => m.hud.fps(rounded));
  }

  private addLine(): HTMLDivElement {
    return this.root.appendChild(document.createElement('div'));
  }
}
