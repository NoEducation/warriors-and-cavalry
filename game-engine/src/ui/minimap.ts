// The minimap in the top-right corner: the ground, the buildings, soldiers and raiders, and where the camera looks;
// + and − zoom in and out round the camera, and a click moves the camera there.
import { drawMarks, drawView } from './minimap-marks';
import { COMPASS_ROSE } from './minimap-compass';
import type { PlayerSight } from '../sim/player-sight';
import type { World } from '../sim/world';
import { MINIMAP_MARKS } from './minimap-colors';
import { type MinimapWindow, minimapWindow, nextZoom } from './minimap-math';
import { MinimapFog } from './minimap-fog';
import { MinimapTerrain } from './minimap-terrain';
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';

/** Where the camera looks, as the minimap shows it. */
export interface MinimapCamera {
  /** The focus on the ground, in tiles (world x and z). */
  readonly x: number;
  readonly z: number;
  /** The camera's turn (`CameraRig.heading`). */
  readonly heading: number;
  /** About how many tiles across the view is. */
  readonly span: number;
}

/** Internal resolution, independent of the compact CSS size. */
const SIZE = 292;

export class Minimap {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D | null;
  private readonly zoomLabel: HTMLSpanElement;
  private readonly compass: HTMLSpanElement;
  private terrain: MinimapTerrain | null = null;
  private fog: MinimapFog | null = null;
  private zoom = 1;
  /** The part of the map drawn last; a click is read against it. */
  private window: MinimapWindow = { x0: 0, y0: 0, size: 1 };

  /** Builds the minimap inside `parent`; `onJump(x, z)` runs when the player clicks a point on it. Create once. */
  public constructor(
    parent: HTMLElement,
    private readonly texts: TextScope,
    onJump: (x: number, z: number) => void,
  ) {
    const root = parent.appendChild(document.createElement('div'));
    root.className = 'minimap panel';
    this.canvas = root.appendChild(document.createElement('canvas'));
    this.canvas.width = SIZE * Math.max(1, Math.round(window.devicePixelRatio || 1));
    this.canvas.height = this.canvas.width;
    texts.bindAttribute(this.canvas, 'title', (m) => m.build.minimap.hint);
    this.context = this.canvas.getContext('2d');
    this.canvas.addEventListener('click', (e) => {
      const box = this.canvas.getBoundingClientRect();
      const { x0, y0, size } = this.window;
      onJump(x0 + ((e.clientX - box.left) / box.width) * size, y0 + ((e.clientY - box.top) / box.height) * size);
    });
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomBy(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
    const bar = root.appendChild(document.createElement('div'));
    bar.className = 'zoom';
    this.addButton(bar, '−', (m) => m.build.minimap.zoomOut, () => this.zoomBy(-1));
    this.compass = bar.appendChild(document.createElement('span'));
    this.compass.className = 'rose';
    texts.bindAttribute(this.compass, 'title', (m) => m.build.minimap.hint);
    this.compass.innerHTML = COMPASS_ROSE;
    this.zoomLabel = bar.appendChild(document.createElement('span'));
    this.addButton(bar, '+', (m) => m.build.minimap.zoomIn, () => this.zoomBy(1));
    this.zoomLabel.textContent = '1×';
  }

  /** Paints the ground of `world`'s map once. Call when a map is shown, before the next `draw`. */
  public showWorld(world: World): void {
    this.terrain?.dispose();
    this.terrain = new MinimapTerrain(world);
    this.fog = new MinimapFog(world.map);
  }

  /** Draws the ground under the fog of war, the player's home area, what `sight` has of buildings, soldiers and raiders, and the camera's view. A few times a second. */
  public draw(world: World, sight: PlayerSight, camera: MinimapCamera): void {
    const context = this.context;
    if (!context || !this.terrain) return;
    const { width, height } = world.map;
    this.window = minimapWindow(width, height, this.zoom, camera.x, camera.z);
    const { x0, y0, size } = this.window;
    const scale = this.canvas.width / size;
    context.fillStyle = MINIMAP_MARKS.background;
    context.fillRect(0, 0, this.canvas.width, this.canvas.height);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(this.terrain.image, x0, y0, size, size, 0, 0, this.canvas.width, this.canvas.height);
    this.fog?.update(sight);
    if (this.fog) context.drawImage(this.fog.image, x0, y0, size, size, 0, 0, this.canvas.width, this.canvas.height);
    context.save();
    context.scale(scale, scale);
    context.translate(-x0, -y0);
    const pixel = size / (this.canvas.clientWidth || 146);
    drawMarks(context, world, sight, pixel);
    drawView(context, camera, pixel, size);
    this.compass.style.setProperty('--bearing', `${-camera.heading}rad`);
    context.restore();
  }

  private zoomBy(step: number): void {
    this.zoom = nextZoom(this.zoom, step);
    this.zoomLabel.textContent = `${this.zoom}×`;
  }

  private addButton(parent: HTMLElement, text: string, title: TextPick, onClick: () => void): void {
    const button = parent.appendChild(document.createElement('button'));
    button.type = 'button';
    button.textContent = text;
    this.texts.bindAttribute(button, 'title', title);
    this.texts.bindAttribute(button, 'aria-label', title);
    button.addEventListener('click', () => {
      button.blur();
      onClick();
    });
  }
}
