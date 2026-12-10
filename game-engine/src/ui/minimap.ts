// The minimap in the top-right corner: the ground, the buildings, soldiers and raiders, and where the camera looks;
// + and − zoom in and out round the camera, and a click moves the camera there.
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import type { World } from '../sim/world';
import { markColor, MINIMAP_MARKS } from './minimap-colors';
import { type MinimapWindow, minimapWindow, nextZoom } from './minimap-math';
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

/** Side of the minimap, in CSS pixels. */
const SIZE = 192;

export class Minimap {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D | null;
  private readonly zoomLabel: HTMLSpanElement;
  private terrain: MinimapTerrain | null = null;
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
    this.zoomLabel = bar.appendChild(document.createElement('span'));
    this.addButton(bar, '+', (m) => m.build.minimap.zoomIn, () => this.zoomBy(1));
    this.zoomLabel.textContent = '1×';
  }

  /** Paints the ground of `world`'s map once. Call when a map is shown, before the next `draw`. */
  public showWorld(world: World): void {
    this.terrain = new MinimapTerrain(world.map);
  }

  /** Draws the ground, the player's home area, buildings, soldiers, raiders and the camera's view. A few times a second. */
  public draw(world: World, camera: MinimapCamera): void {
    const context = this.context;
    if (!context || !this.terrain) return;
    const { width, height } = world.map;
    this.window = minimapWindow(width, height, this.zoom, camera.x, camera.z);
    const { x0, y0, size } = this.window;
    const scale = this.canvas.width / size;
    context.fillStyle = MINIMAP_MARKS.background;
    context.fillRect(0, 0, this.canvas.width, this.canvas.height);
    context.imageSmoothingEnabled = false;
    context.drawImage(this.terrain.image, x0, y0, size, size, 0, 0, this.canvas.width, this.canvas.height);
    context.save();
    context.scale(scale, scale);
    context.translate(-x0, -y0);
    this.drawMarks(context, world, scale);
    this.drawView(context, camera, scale);
    context.restore();
  }

  /** The home area ring, the buildings, and a dot per soldier and raider. */
  private drawMarks(context: CanvasRenderingContext2D, world: World, scale: number): void {
    const own = world.homeAreas.find((area) => area.slot === world.homeSlot);
    if (own) {
      context.strokeStyle = MINIMAP_MARKS.homeArea;
      context.lineWidth = 1.5 / scale;
      context.beginPath();
      context.arc(own.cx + 0.5, own.cy + 0.5, own.radius, 0, Math.PI * 2);
      context.stroke();
    }
    const war = world.isWar;
    for (const object of world.objects()) {
      const info = OBJECT_KINDS[object.kind];
      if (!info.buildable || object.kind === ObjectKind.Tree) continue;
      context.fillStyle = markColor(object.owner, war, MINIMAP_MARKS.building);
      context.fillRect(object.tx, object.ty, Math.max(info.width, 2 / scale), Math.max(info.height, 2 / scale));
    }
    const dot = Math.max(1.2, 3.5 / scale);
    for (const unit of world.units()) {
      context.fillStyle = markColor(unit.owner, war, MINIMAP_MARKS.soldier);
      context.fillRect(unit.tx + 0.5 - dot / 2, unit.ty + 0.5 - dot / 2, dot, dot);
    }
  }

  /** A frame round what the camera looks at, turned with it. */
  private drawView(context: CanvasRenderingContext2D, camera: MinimapCamera, scale: number): void {
    context.save();
    context.translate(camera.x, camera.z);
    context.rotate(-camera.heading);
    context.strokeStyle = MINIMAP_MARKS.view;
    context.lineWidth = 1.5 / scale;
    context.strokeRect(-camera.span / 2, -camera.span * 0.35, camera.span, camera.span * 0.7);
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
    button.addEventListener('click', () => {
      button.blur();
      onClick();
    });
  }
}
