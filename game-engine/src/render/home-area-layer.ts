// The home areas drawn on the ground: a thin band around each, gold for the player's own, muted red for the others
// (in a war match, each in its slot's banner colour).
// The own ring pulses brightly during the opening and fades to a faint line afterwards.
import * as THREE from 'three';
import type { HomeArea } from '../sim/home-area';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { World } from '../sim/world';
import { disposeObject } from './dispose-object';
import { MountainRelief } from './mountain-relief';
import { playerPalette } from './player-colors';
import type { WorldLayer } from './world-layer';

/** Ring tuning, in world units and sRGB hex colours. Tune by editing these values. */
export const HOME_RING_CONFIG = Object.freeze({
  /** Points around a ring; short steps keep the band on the ground over hills. */
  segments: 256,
  /** Band width, centred half a tile outside the area's radius (just past its edge tiles). */
  width: 0.9,
  /** Height above the ground, so the band does not sink into the terrain. */
  lift: 0.15,
  ownColor: 0xf2c14e,
  otherColor: 0xb0473a,
  /** Own ring during the opening: pulses between these opacities, one cycle every `pulseSeconds`. */
  pulseLow: 0.7,
  pulseHigh: 1,
  pulseSeconds: 1.6,
  /** Own ring after the opening, and every other ring. */
  settledOpacity: 0.35,
  otherOpacity: 0.55,
});

export class HomeAreaLayer implements WorldLayer {
  /** Add this to the scene; holds one ring mesh per home area, in slot order. */
  public readonly object = new THREE.Group();
  private readonly own: THREE.MeshBasicMaterial | null = null;
  private readonly relief: MountainRelief;
  /** The radius each ring is drawn at, in slot order. */
  private readonly radii: number[] = [];
  private readonly clock = new THREE.Clock();

  /**
   * Builds the rings of `world`'s home areas on its ground. An enemy's ring changes size only while `sight` sees its
   * middle, so it does not tell of a Keep upgraded out of sight. Call once per world; `dispose` frees them.
   */
  public constructor(world: World, private readonly sight: Sight = ALL_SEEN) {
    const c = HOME_RING_CONFIG;
    this.relief = new MountainRelief(world.map);
    for (const area of world.homeAreas) {
      const isOwn = area.slot === world.homeSlot;
      const color = world.isWar ? playerPalette(area.slot).banner : isOwn ? c.ownColor : c.otherColor;
      const material = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: isOwn ? c.pulseHigh : c.otherOpacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.ringGeometry(area), material);
      mesh.renderOrder = 1;
      this.object.add(mesh);
      this.radii.push(area.radius);
      if (isOwn) this.own = material;
    }
  }

  /** Fits the rings to the areas' sizes, pulses the own one while the opening lasts and settles it afterwards. Call once per frame. */
  public update(world: World): void {
    this.fit(world);
    if (!this.own) return;
    const c = HOME_RING_CONFIG;
    if (world.opening?.phase !== 'opening') {
      this.own.opacity = c.settledOpacity;
      return;
    }
    const wave = 0.5 + 0.5 * Math.sin((this.clock.getElapsedTime() / c.pulseSeconds) * Math.PI * 2);
    this.own.opacity = c.pulseLow + (c.pulseHigh - c.pulseLow) * wave;
  }

  /** Frees the rings' geometries and materials. Call once, after removing `object`. */
  public dispose(): void {
    disposeObject(this.object);
  }

  /** Redraws the ring of every area that has changed size since it was drawn. */
  private fit(world: World): void {
    world.homeAreas.forEach((area, i) => {
      if (area.radius === this.radii[i] || !this.sight.seesFigure(area.slot, area.cx, area.cy)) return;
      const mesh = this.object.children[i] as THREE.Mesh;
      mesh.geometry.dispose();
      mesh.geometry = this.ringGeometry(area);
      this.radii[i] = area.radius;
    });
  }

  /** A flat band around `area` whose every point sits `lift` above the ground under it. */
  private ringGeometry(area: HomeArea): THREE.BufferGeometry {
    const { segments, width, lift } = HOME_RING_CONFIG;
    const cx = area.cx + 0.5;
    const cz = area.cy + 0.5;
    const mid = area.radius + 0.5;
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      for (const r of [mid - width / 2, mid + width / 2]) {
        const x = cx + Math.cos(angle) * r;
        const z = cz + Math.sin(angle) * r;
        positions.push(x, this.relief.heightAt(x, z) + lift, z);
      }
      if (i < segments) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    return geometry;
  }
}
