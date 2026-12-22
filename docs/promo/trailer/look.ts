// The film's light: the game's scene under a sunset sky, without the markers that belong to the interface.
import * as THREE from 'three';
import { HealthBars } from '../../../game-engine/src/render/health-bars';
import { HomeAreaLayer } from '../../../game-engine/src/render/home-area-layer';
import { ProductionLabels } from '../../../game-engine/src/render/production-labels';
import { VacancyMarkers } from '../../../game-engine/src/render/vacancy-markers';
import type { Stage } from './stage';

export interface Light { readonly az: number; readonly el: number; readonly sun?: number; readonly sky?: number; readonly fogNear?: number; readonly fogFar?: number; readonly color?: number; readonly fog?: number }

const SKY = {
  vertex: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
  fragment: `varying vec3 d; uniform vec3 sun; uniform vec3 haze; uniform float t;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
    void main(){
      vec3 v = normalize(d); float y = max(v.y, 0.0);
      float s = max(dot(v, sun), 0.0);
      vec3 low = mix(vec3(.150,.052,.040), vec3(.62,.20,.055), pow(s, 6.0));
      vec3 high = mix(vec3(.018,.012,.028), vec3(.085,.022,.028), pow(s, 2.0));
      vec3 c = mix(low, high, smoothstep(0.0, 0.42, y));
      vec2 q = v.xz / (y + 0.14);
      float cl = smoothstep(.46, .78, fbm(q * vec2(.9, 1.5) + t * .02)) * smoothstep(0.0, .10, y);
      vec3 lit = mix(vec3(.040,.016,.024), vec3(.75,.23,.07), pow(s, 3.0) * .85 + .05);
      c = mix(c, lit, cl * .75);
      c += vec3(1.0,.62,.25) * (pow(s, 90.0) * .5 + pow(s, 1400.0) * 3.0);
      c = mix(haze, c, smoothstep(-0.02, 0.055, v.y));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
};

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
      vertexShader: SKY.vertex, fragmentShader: SKY.fragment, side: THREE.BackSide, depthWrite: false, fog: false,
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
