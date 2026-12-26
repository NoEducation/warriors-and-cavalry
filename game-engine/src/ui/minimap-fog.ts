// The fog of war on the minimap: the sketched chart over land nobody has seen, shade over land nobody watches.
import type { GameMap } from '../sim/game-map';
import type { Sight } from '../sim/sight';
import { type SketchChart, sketchChart } from '../sim/sketch-chart';
import { MINIMAP_MARKS as ink } from './minimap-colors';

/** Tiles between the drawn mountains on the chart, and the least share of rock that earns one. */
const PEAK_STEP = 14;
const PEAK_ROCK = 0.4;

/** Paints `chart` into `pixels` (RGBA, a pixel per tile): paper with an inked coast and one line of sea strokes. Pure. */
export function paintChart(chart: SketchChart, pixels: Uint8ClampedArray): void {
  for (let i = 0; i < chart.coast.length; i++) {
    const coast = chart.coast[i];
    const paper = coast > 0 ? ink.paper : ink.paperSea;
    const pen = Math.abs(coast) <= 1 ? 0.85 : coast < -3 && coast >= -4 ? 0.35 : 0;
    for (let k = 0; k < 3; k++) pixels[i * 4 + k] = paper[k] + (ink.pen[k] - paper[k]) * pen;
    pixels[i * 4 + 3] = 255;
  }
}

/** Paints into `out` what `sight` leaves over the terrain: `chart` where unexplored, shade out of sight, else nothing. Pure. */
export function paintFog(sight: Sight, chart: Uint8ClampedArray, width: number, out: Uint8ClampedArray): void {
  for (let i = 0; i < out.length; i += 4) {
    const tx = (i / 4) % width;
    const ty = Math.floor(i / 4 / width);
    if (sight.sees(tx, ty)) out[i + 3] = 0;
    else if (sight.explored(tx, ty)) for (let k = 0; k < 4; k++) out[i + k] = ink.unwatched[k];
    else for (let k = 0; k < 4; k++) out[i + k] = chart[i + k];
  }
}

export class MinimapFog {
  /** Draw this over the terrain; one pixel per tile. */
  public readonly image = document.createElement('canvas');
  private readonly context: CanvasRenderingContext2D | null;
  private readonly chart: ImageData | null = null;
  private readonly fog: ImageData | null = null;
  private version = -1;

  /** Draws the chart of `map` once. Create with each new map. */
  public constructor(map: GameMap) {
    const { width, height } = map;
    this.image.width = width;
    this.image.height = height;
    this.context = this.image.getContext('2d', { willReadFrequently: true });
    if (!this.context) return;
    const sketch = sketchChart(map);
    const paper = this.context.createImageData(width, height);
    paintChart(sketch, paper.data);
    this.context.putImageData(paper, 0, 0);
    this.drawPeaks(this.context, sketch);
    this.chart = this.context.getImageData(0, 0, width, height);
    this.fog = this.context.createImageData(width, height);
  }

  /** Brings the fog in line with `sight`. Call before drawing `image`. */
  public update(sight: Sight): void {
    if (!this.context || !this.chart || !this.fog || sight.version === this.version) return;
    this.version = sight.version;
    paintFog(sight, this.chart.data, this.chart.width, this.fog.data);
    this.context.putImageData(this.fog, 0, 0);
  }

  private drawPeaks(context: CanvasRenderingContext2D, sketch: SketchChart): void {
    context.strokeStyle = `rgb(${ink.pen.join(' ')})`;
    context.lineWidth = 1.6;
    context.beginPath();
    for (let row = 0, y = PEAK_STEP / 2; y < sketch.height; y += PEAK_STEP, row++) {
      for (let x = PEAK_STEP * (row % 2 ? 1 : 0.5); x < sketch.width; x += PEAK_STEP) {
        if (sketch.rock[y * sketch.width + x] < PEAK_ROCK) continue;
        context.moveTo(x - 5, y + 4);
        context.lineTo(x, y - 4);
        context.lineTo(x + 5, y + 4);
      }
    }
    context.stroke();
  }
}
