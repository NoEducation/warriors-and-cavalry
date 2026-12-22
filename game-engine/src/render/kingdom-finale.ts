import * as THREE from 'three';
import { disposeObject } from './dispose-object';
import { groundHeightAt } from './ground-height-at';
import type { World } from '../sim/world';

export class KingdomFinale {
  public readonly object = new THREE.Group();
  private readonly light = new THREE.PointLight(0xff8426, 32, 13);
  private readonly smoke: THREE.Mesh<THREE.IcosahedronGeometry, THREE.MeshBasicMaterial>[] = [];

  /** A plume above the ruined Keep, lit from below by embers. */
  public burn(world: World, x: number, z: number, seconds: number): void {
    if (!this.smoke.length) {
      this.object.position.set(x, groundHeightAt(world.map, x, z), z);
      this.object.add(this.light);
      this.light.position.y = 1;
      for (let i = 0; i < 54; i++) {
        const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(1), material);
        this.smoke.push(puff);
        this.object.add(puff);
      }
    }
    this.light.intensity = 36 + 10 * Math.sin(seconds * 12);
    this.smoke.forEach((puff, i) => {
      const flame = i < 24;
      const t = (seconds * (flame ? 1.25 : 0.26) + i * 0.618) % 1;
      const radius = flame ? 0.44 * (1 - t) : 0.32 + t * 1.12;
      puff.position.set(Math.sin(13 * i) * 1.3 + t * t * 1.7, t * (flame ? 2 : 7), Math.cos(i * 5) * 1.5);
      puff.scale.set(radius, radius * (flame ? 2.6 : 1), radius);
      puff.rotation.y = seconds + i;
      puff.material.color.setHex(flame ? (t < 0.36 ? 0xffc33e : 0xe94c0c) : 0x383432);
      puff.material.opacity = (1 - t) * (flame ? 1 : 0.65);
    });
  }

  /** Release all effects when another kingdom loads. */
  public clear(): void {
    disposeObject(this.object);
    this.object.clear();
    this.smoke.length = 0;
  }
}
