// Draws a scene by the light of the hour and under the fog of war: first into a texture with its depth, then the light of
// the torches, then once over the whole picture with the night, the chart and the dimming (see `shaders/fog/`).
import * as THREE from 'three';
import type { GameMap } from '../../sim/game-map';
import type { Sight } from '../../sim/sight';
import { SKETCH_CONFIG, sketchChart } from '../../sim/sketch-chart';
import { TileType } from '../../sim/tiles';
import { nightLookAt } from '../night/night-look';
import type { TorchLights } from '../night/torch-lights';
import { SCENE_LOOK_CONFIG } from '../scene-look';
import { chartTexture } from './chart-texture';
import fragmentShader from '../shaders/fog/fragment.glsl';
import vertexShader from '../shaders/fog/vertex.glsl';
import { FogTexture } from './fog-texture';

/** Look and timing; frozen, tune by editing the source. */
export const FOG_PASS_CONFIG = Object.freeze({
  /** What remembered land is multiplied by, after losing half its colour: cold and dark. */
  dimTint: Object.freeze([0.78, 0.8, 0.86] as const),
  /** Haze over the far end of the chart, in world units from the camera; it starts later than the land's own. */
  hazeNear: 150,
  hazeFar: 420,
  /** Seconds the fog takes to lift when the whole map is revealed. */
  liftSeconds: 1.5,
  /** Longest frame step, so a stalled tab does not jump. */
  maxStep: 0.1,
});

export class FogOfWarPass {
  private readonly fog: FogTexture;
  private readonly chart: THREE.DataTexture;
  private readonly target: THREE.WebGLRenderTarget;
  private readonly material: THREE.ShaderMaterial;
  private readonly quad: THREE.Mesh;
  private readonly screen = new THREE.Scene();
  private readonly screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly size = new THREE.Vector2();
  private readonly toWorld = new THREE.Matrix4();
  private readonly eye = new THREE.Vector3();

  /**
   * The fog over `map`, lit by `torches` at night; with `foggy` false only the night, as if the fog had lifted. Create once
   * per world; `dispose` frees it, but not `torches`.
   */
  public constructor(map: GameMap, private readonly torches: TorchLights, foggy = true) {
    const c = FOG_PASS_CONFIG;
    this.fog = new FogTexture(map.width, map.height);
    this.chart = chartTexture(sketchChart(map));
    this.target = this.createTarget();
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        sceneColor: { value: this.target.texture },
        sceneDepth: { value: this.target.depthTexture },
        fogMap: { value: this.fog.texture },
        chartMap: { value: this.chart },
        toWorld: { value: this.toWorld },
        eye: { value: this.eye },
        mapSize: { value: new THREE.Vector2(map.width, map.height) },
        sheetHeight: { value: lowlandHeight(map) },
        coastRange: { value: SKETCH_CONFIG.maxDistance },
        hazeColor: { value: new THREE.Color(SCENE_LOOK_CONFIG.fogColor).convertLinearToSRGB() },
        hazeRange: { value: new THREE.Vector2(c.hazeNear, c.hazeFar) },
        dimTint: { value: new THREE.Vector3(...c.dimTint) },
        strength: { value: foggy ? 1 : 0 },
        torchLight: { value: torches.target.texture },
        hourLight: { value: new THREE.Vector3(1, 1, 1) },
        darkness: { value: 0 },
        time: { value: 0 },
      },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.screen.add(this.quad);
  }

  /**
   * Moves the fog on by `seconds` towards `sight`, and the light to the hour of `tick`; with `lifted`, the fog clears from
   * the whole map. Call once per frame.
   */
  public update(sight: Sight, seconds: number, lifted: boolean, tick: number): void {
    const step = Math.min(FOG_PASS_CONFIG.maxStep, Math.max(0, seconds));
    this.fog.update(sight, step);
    const { strength, hourLight, darkness, time } = this.material.uniforms;
    const look = nightLookAt(tick);
    hourLight.value.set(...look.light);
    darkness.value = look.darkness;
    time.value += step;
    if (lifted) strength.value = Math.max(0, strength.value - step / FOG_PASS_CONFIG.liftSeconds);
  }

  /** Draws `scene` from `camera` onto `webgl`'s canvas, under the fog. Call once per frame, after `update`. */
  public render(webgl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    const { strength, darkness } = this.material.uniforms;
    if (strength.value === 0 && darkness.value === 0) {
      webgl.render(scene, camera);
      return;
    }
    webgl.getDrawingBufferSize(this.size);
    this.target.setSize(this.size.x, this.size.y);
    webgl.setRenderTarget(this.target);
    webgl.render(scene, camera);
    this.torches.render(webgl, camera, this.target.depthTexture, this.size);
    webgl.setRenderTarget(null);
    this.toWorld.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    webgl.render(this.screen, this.screenCamera);
  }

  /** Frees the textures, the target and the shader. Call once. */
  public dispose(): void {
    this.fog.dispose();
    this.chart.dispose();
    this.target.depthTexture?.dispose();
    this.target.dispose();
    this.material.dispose();
    this.quad.geometry.dispose();
  }

  /**
   * A target the scene looks the same in as on the canvas. three.js writes linear colour into ordinary targets, which
   * would change how the water, mist and shadows blend; marked like its own XR targets, this one gets display colours.
   */
  private createTarget(): THREE.WebGLRenderTarget {
    const target = new THREE.WebGLRenderTarget(1, 1, {
      magFilter: THREE.NearestFilter,
      minFilter: THREE.NearestFilter,
      colorSpace: THREE.SRGBColorSpace,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
    });
    (target as THREE.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    return target;
  }
}

/** The mean height of the map's grass and sand: where the chart lies, so its edge meets the land it covers. */
function lowlandHeight(map: GameMap): number {
  let sum = 0;
  let count = 0;
  for (let ty = 0; ty < map.height; ty += 4) {
    for (let tx = 0; tx < map.width; tx += 4) {
      const type = map.tileAt(tx, ty);
      if (type !== TileType.Grass && type !== TileType.Sand) continue;
      sum += map.tileHeight(tx, ty);
      count++;
    }
  }
  return count > 0 ? sum / count : 0;
}
