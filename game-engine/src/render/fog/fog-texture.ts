// The fog of war as a texture, one texel per tile: how far each tile has turned from chart to land (red) and from
// remembered to in sight (green). Both ease towards what the player sees, so the fog rolls back instead of jumping.
import * as THREE from 'three';
import type { Sight } from '../../sim/sight';

/** Tuning; frozen, tune by editing the source. */
export const FOG_TEXTURE_CONFIG = Object.freeze({
  /** Seconds a tile takes to change all the way. */
  fadeSeconds: 0.7,
  /** Seconds between two steps of the fade: each uploads the texture. */
  stepSeconds: 1 / 30,
});

export class FogTexture {
  public readonly texture: THREE.DataTexture;
  private readonly now: Uint8Array;
  private readonly goal: Uint8Array;
  private version = -1;
  private waited = 0;
  private settled = false;

  /** All fogged; the first `update` shows what is seen at once, without a fade. */
  public constructor(
    private readonly width: number,
    private readonly height: number,
  ) {
    this.now = new Uint8Array(width * height * 2);
    this.goal = new Uint8Array(width * height * 2);
    this.texture = new THREE.DataTexture(this.now, width, height, THREE.RGFormat);
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearFilter;
  }

  /** Eases the fog `seconds` further towards `sight`. Call once per frame. */
  public update(sight: Sight, seconds: number): void {
    if (sight.version !== this.version) {
      const first = this.version < 0;
      this.version = sight.version;
      this.aim(sight);
      this.settled = false;
      if (first) {
        this.now.set(this.goal);
        this.texture.needsUpdate = true;
      }
    }
    this.waited += seconds;
    if (this.settled || this.waited < FOG_TEXTURE_CONFIG.stepSeconds) return;
    const step = Math.max(1, Math.round((255 * this.waited) / FOG_TEXTURE_CONFIG.fadeSeconds));
    this.waited = 0;
    this.settled = !this.ease(step);
    if (!this.settled) this.texture.needsUpdate = true;
  }

  /** How far tile (tx, ty) has turned: `explored` and `inSight`, each 0 to 1. */
  public at(tx: number, ty: number): { readonly explored: number; readonly inSight: number } {
    const i = (ty * this.width + tx) * 2;
    return { explored: this.now[i] / 255, inSight: this.now[i + 1] / 255 };
  }

  /** Frees the texture. Call once. */
  public dispose(): void {
    this.texture.dispose();
  }

  private aim(sight: Sight): void {
    let i = 0;
    for (let ty = 0; ty < this.height; ty++) {
      for (let tx = 0; tx < this.width; tx++) {
        this.goal[i++] = sight.explored(tx, ty) ? 255 : 0;
        this.goal[i++] = sight.sees(tx, ty) ? 255 : 0;
      }
    }
  }

  /** Moves every value at most `step` towards its goal; false when all were there already. */
  private ease(step: number): boolean {
    const { now, goal } = this;
    let moved = false;
    for (let i = 0; i < now.length; i++) {
      const left = goal[i] - now[i];
      if (left === 0) continue;
      now[i] += left > 0 ? Math.min(step, left) : Math.max(-step, left);
      moved = true;
    }
    return moved;
  }
}
