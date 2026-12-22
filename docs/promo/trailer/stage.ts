// The film stage: a real game world drawn by the game's own WorldView, stepped by the film clock, with a free camera.
import * as THREE from 'three';
import { groundHeightAt } from '../../../game-engine/src/render/ground-height-at';
import { WorldView } from '../../../game-engine/src/render/world-view';
import { Economy } from '../../../game-engine/src/sim/economy';
import { MapGenerator } from '../../../game-engine/src/sim/map-generator';
import type { HomeArea } from '../../../game-engine/src/sim/home-area';
import type { World } from '../../../game-engine/src/sim/world';

export const W = 1920;
export const H = 1080;

export interface Cam { readonly eye: readonly number[]; readonly at: readonly number[]; readonly fov?: number; readonly roll?: number }

declare global { interface Window { filmNow: number; realNow: () => number } }

export const canvas = document.createElement('canvas');
export const gl = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
gl.setPixelRatio(1);
gl.setSize(W, H, false);
document.body.append(canvas);

export function setScale(s: number): void { gl.setSize(W * s, H * s, false); }

/** A war world of `seed`, both sides rich enough to place whatever a scene needs. */
export function makeWorld(seed: number, size: number, sites?: readonly HomeArea[]): World {
  const generator = new MapGenerator();
  const layout = generator.generateLayout({ seed, width: size, height: size });
  const homeAreas = sites ?? [{ slot: 0, cx: 48, cy: 48, radius: 40 }, { slot: 1, cx: 144, cy: 144, radius: 40 }];
  return generator.buildWorld({ ...layout, homeAreas }, { homeAreas, homeSlot: 0, openingTicks: 100000, players: [0, 1], raids: false });
}

/** Fills slot `slot`'s stores, so a scene can be built without waiting for its workers. */
export function enrich(world: World, slot: number): void {
  const economy = world.economyOf(slot) as Economy;
  for (let kind = 0; kind < 6; kind++) economy.add(kind as never, 1000);
}

export class Stage {
  public readonly view = new WorldView();
  public readonly camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 1000);
  /** Ticks since the scene began, with the fraction. */
  public time = 0;
  private done = 0;
  /** Called before every tick with its number, and after it; for staging and for the sound. */
  public before: (tick: number) => void = () => {};
  public after: () => void = () => {};
  public constructor(public readonly world: World) {
    this.view.showWorld(world);
  }
  public ground(x: number, z: number): number { return groundHeightAt(this.world.map, x, z); }
  /** Moves the world on by `seconds` of game time. */
  public step(seconds: number): void {
    this.time += seconds * 10;
    window.filmNow += seconds * 1000;
    while (this.done + 1 <= this.time) { this.before(this.done); this.world.tick(); this.done++; this.after(); this.sync(0); }
  }
  /** Lets every layer notice each tick, so no arrow or fall is missed between frames. */
  private sync(fraction: number): void { this.view.update(this.world, fraction); }
  /** Eye and target heights are above the ground under them. */
  public aim(c: Cam): void {
    const [ex, ey, ez] = c.eye as number[]; const [ax, ay, az] = c.at as number[];
    this.camera.fov = c.fov ?? 30;
    this.camera.position.set(ex!, ey!, ez!);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(ax!, ay!, az!);
    if (c.roll) this.camera.rotateZ(c.roll);
    this.camera.updateProjectionMatrix();
    const d = Math.hypot(ex! - ax!, ey! - ay!, ez! - az!);
    this.view.look(this.camera, { x: ax!, z: az! }, d);
  }
  public show(): void { this.sync(this.time - this.done); }
  public draw(): void {
    this.show();
    gl.render(this.view.scene, this.camera);
  }
}

export async function shot(name: string, source: HTMLCanvasElement = canvas): Promise<void> {
  const blob = await new Promise<Blob | null>((r) => source.toBlob(r, 'image/jpeg', 0.88));
  await fetch(`/__save?f=${name}.jpg`, { method: 'POST', body: blob });
}

/** Collects frames into one contact sheet, `cols` wide, each with its label. */
export class Sheet {
  private readonly sheet = document.createElement('canvas');
  private readonly g = this.sheet.getContext('2d')!;
  private n = 0;
  public constructor(private readonly cols: number, rows: number, private readonly w = 640) {
    this.sheet.width = cols * w; this.sheet.height = rows * w * 9 / 16;
  }
  public add(label: string, source: HTMLCanvasElement = canvas): void {
    const h = this.w * 9 / 16; const x = (this.n % this.cols) * this.w; const y = Math.floor(this.n++ / this.cols) * h;
    this.g.imageSmoothingQuality = 'high';
    this.g.drawImage(source, x, y, this.w, h);
    this.g.font = '16px sans-serif'; this.g.fillStyle = '#ff0'; this.g.fillText(label, x + 6, y + 18);
  }
  public save(name: string): Promise<void> { return shot(name, this.sheet); }
}
