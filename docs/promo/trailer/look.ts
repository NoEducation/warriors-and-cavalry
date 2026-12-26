// The film's light: the game's scene under a sunset sky, without the markers that belong to the interface.
import * as THREE from 'three';
import { HealthBars } from '../../../game-engine/src/render/health-bars';
import { HomeAreaLayer } from '../../../game-engine/src/render/home-area-layer';
import { ProductionLabels } from '../../../game-engine/src/render/production-labels';
import { VacancyMarkers } from '../../../game-engine/src/render/vacancy-markers';
import skyFragment from './shaders/sky-fragment.glsl';
import skyVertex from './shaders/sky-vertex.glsl';
import type { Stage } from './stage';

export interface Light { readonly az: number; readonly el: number; readonly sun?: number; readonly sky?: number; readonly fogNear?: number; readonly fogFar?: number; readonly color?: number; readonly fog?: number }

export class Look {
  private readonly sun: THREE.DirectionalLight;
  private readonly hemi: THREE.HemisphereLight;
  private readonly ambient: THREE.AmbientLight;
  private readonly sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;

  public constructor(private readonly stage: Stage) {
    const { scene } = stage.view;
    const find = <T>(type: string): T => scene.children.find((c) => (c as { type: string }).type === type) as T;
    this.sun = find('DirectionalLight'); this.hemi = find('HemisphereLight'); this.ambient = find('AmbientLight');
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({
      vertexShader: skyVertex, fragmentShader: skyFragment, side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sun: { value: new THREE.Vector3() }, haze: { value: new THREE.Color() }, t: { value: 0 } } }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    scene.add(this.sky);
    this.set({ az: -60, el: 14 });
    const layers = (stage.view as never as { layers: { object: THREE.Object3D; update: (w: unknown, f: number) => void }[] }).layers;
    for (const layer of layers) {
      if (!(layer instanceof HomeAreaLayer || layer instanceof ProductionLabels || layer instanceof VacancyMarkers || layer instanceof HealthBars)) continue;
      const update = layer.update.bind(layer) as (w: unknown, f: number) => void;
      layer.update = ((w: unknown, f: number) => { update(w, f); layer.object.visible = false; }) as never;
    }
  }

  /** `az`: compass bearing of the sun in degrees (0 north, 90 east), `el`: its height. */
  public set(l: Light): void {
    const [a, e] = [l.az * Math.PI / 180, l.el * Math.PI / 180];
    const dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    this.sky.material.uniforms.sun!.value.copy(dir);
    this.sun.position.copy(dir).setY(Math.max(dir.y, 0.32));
    this.sun.color.setHex(l.color ?? 0xffb070); this.sun.intensity = l.sun ?? 4.2;
    this.hemi.color.setHex(0xa9a6c4); this.hemi.groundColor.setHex(0x59361f); this.hemi.intensity = l.sky ?? 1.7;
    this.ambient.intensity = 0.42;
    const fog = this.stage.view.scene.fog as THREE.Fog;
    fog.color.setHex(l.fog ?? 0x7a4030); this.sky.material.uniforms.haze!.value.copy(fog.color); fog.near = l.fogNear ?? 45; fog.far = l.fogFar ?? 260;
  }

  public update(seconds: number): void { this.sky.material.uniforms.t!.value = seconds; }
}
