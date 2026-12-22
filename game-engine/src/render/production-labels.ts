import * as THREE from 'three';
import { OBJECT_KINDS } from '../sim/object-kind';
import type { World } from '../sim/world';
import { floorHeight } from './floor-height';
import type { WorldLayer } from './world-layer';

interface Credit {
  readonly id: number;
  readonly amount: number;
}

interface Label {
  readonly sprite: THREE.Sprite;
  readonly start: number;
  readonly base: number;
}

const DURATION_TICKS = 18;

/** One rising number over each local workplace when its output enters storage. */
export class ProductionLabels implements WorldLayer {
  public readonly object = new THREE.Group();
  private readonly pending: Credit[] = [];
  private readonly labels = new Set<Label>();
  private readonly unsubscribe: () => void;

  public constructor(world: World) {
    this.unsubscribe = world.onDeposit((id, amount) => this.pending.push({ id, amount }));
  }

  /** Resolve positions after the simulation tick, then animate in game time. */
  public update(world: World, tickFraction: number): void {
    const now = world.tickCount + tickFraction;
    for (const { id, amount } of this.pending) {
      const building = world.objectById(id);
      if (!building) continue;
      const { tx, ty, kind } = building;
      const { width, height } = OBJECT_KINDS[kind];
      const base = floorHeight(world.map, kind, tx, ty) + Math.max(width, height) * 0.6 + 1;
      const sprite = this.makeSprite(amount);
      sprite.position.set(tx + width / 2, base, ty + height / 2);
      this.object.add(sprite);
      this.labels.add({ sprite, start: now, base });
    }
    this.pending.length = 0;
    for (const label of this.labels) {
      const age = Math.max(0, (now - label.start) / DURATION_TICKS);
      if (age >= 1) this.remove(label);
      else {
        label.sprite.position.y = label.base + age * 1.4;
        label.sprite.material.opacity = 1 - age * age;
      }
    }
  }

  /** Stop observing production and release remaining textures. */
  public dispose(): void {
    this.unsubscribe();
    for (const label of this.labels) this.remove(label);
  }

  private remove(label: Label): void {
    this.object.remove(label.sprite);
    label.sprite.material.map?.dispose();
    label.sprite.material.dispose();
    this.labels.delete(label);
  }

  private makeSprite(amount: number): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;
    ctx.font = 'bold 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#21180e';
    ctx.fillStyle = '#ffea91';
    ctx.strokeText('+' + amount, 96, 50);
    ctx.fillText('+' + amount, 96, 50);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
    }));
    sprite.scale.set(2.4, 1.2, 1);
    sprite.renderOrder = 100;
    return sprite;
  }
}
