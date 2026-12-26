// The sea: one plane at sea level over the map and an open sea far past its edges, coloured by a shader from a texture of
// the water depth and the distance to the shore at each corner.
import * as THREE from 'three';
import type { GameMap } from '../sim/game-map';
import { MAPGEN_CONFIG } from '../sim/map-generator';
import { SCENE_LOOK_CONFIG } from './scene-look';
import { shoreDistances } from './shore-distance';
import { WATER_CONFIG } from './water-config';
import { WATER_FRAGMENT_SHADER, WATER_VERTEX_SHADER } from './water-shader';
import type { WorldLayer } from './world-layer';

/**
 * The sea texture of `map`, two bytes per corner: the water depth (sea level minus height), mapped from
 * [landDepth, maxDepth] to 0..255, and the distance to the shore, from [0, maxShore]. Pure.
 */
export function encodeSea(map: GameMap): Uint8Array {
  const { landDepth, maxDepth, maxShore } = WATER_CONFIG;
  const shore = shoreDistances(map, MAPGEN_CONFIG.seaLevel, maxShore);
  const data = new Uint8Array(shore.length * 2);
  const byte = (t: number): number => Math.round(255 * Math.min(1, Math.max(0, t)));
  for (let i = 0; i < shore.length; i++) {
    data[2 * i] = byte((MAPGEN_CONFIG.seaLevel - map.heights[i] - landDepth) / (maxDepth - landDepth));
    data[2 * i + 1] = byte(shore[i] / maxShore);
  }
  return data;
}

export class WaterLayer implements WorldLayer {
  /** Add this to the scene; holds the sea surface. */
  public readonly object = new THREE.Group();
  private readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly seaTexture: THREE.DataTexture;
  private readonly clock = new THREE.Clock();

  /** Builds the sea surface for `map`. Call once per map; `dispose` frees it. */
  public constructor(map: GameMap) {
    const c = WATER_CONFIG;
    this.seaTexture = new THREE.DataTexture(encodeSea(map), map.width + 1, map.height + 1, THREE.RGFormat);
    this.seaTexture.unpackAlignment = 2;
    this.seaTexture.magFilter = THREE.LinearFilter;
    this.seaTexture.minFilter = THREE.LinearFilter;
    this.seaTexture.needsUpdate = true;
    const geometry = new THREE.PlaneGeometry(map.width + 2 * c.openSeaMargin, map.height + 2 * c.openSeaMargin)
      .rotateX(-Math.PI / 2) // plane normal +z -> +y
      .translate(map.width / 2, MAPGEN_CONFIG.seaLevel, map.height / 2);
    const material = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        seaMap: { value: this.seaTexture },
        mapSize: { value: new THREE.Vector2(map.width, map.height) },
        time: { value: 0 },
        landDepth: { value: c.landDepth },
        maxDepth: { value: c.maxDepth },
        maxShore: { value: c.maxShore },
        shallowColor: { value: new THREE.Color(c.shallowColor) },
        midColor: { value: new THREE.Color(c.midColor) },
        deepColor: { value: new THREE.Color(c.deepColor) },
        foamColor: { value: new THREE.Color(c.foamColor) },
        openSeaColor: { value: new THREE.Color(c.openSeaColor) },
        openSeaBlend: { value: new THREE.Vector2(c.openSeaBlend[0], c.openSeaBlend[1]) },
        openSeaWobble: { value: c.openSeaWobble },
        skyLow: { value: new THREE.Color(c.skyLow) },
        skyHigh: { value: new THREE.Color(c.skyHigh) },
        sunGlint: { value: new THREE.Color(c.sunGlint) },
        sunDirection: { value: new THREE.Vector3().copy(SCENE_LOOK_CONFIG.sunDirection as THREE.Vector3).normalize() },
      },
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.object.add(this.mesh);
  }

  /** Seconds of wave motion so far. */
  public get time(): number {
    return this.mesh.material.uniforms.time.value as number;
  }

  /** Moves the waves on by the wall-clock time since the last frame. Part of WorldLayer; call once per frame. */
  public update(): void {
    this.advance(this.clock.getDelta());
  }

  /** Moves the waves on by `seconds` (at most WATER_CONFIG.maxStep). Call from `update`, or directly in tests. */
  public advance(seconds: number): void {
    const step = Math.min(WATER_CONFIG.maxStep, Math.max(0, seconds));
    this.mesh.material.uniforms.time.value = this.time + step;
  }

  /** Removes the surface and frees its geometry, material and texture. Call once. */
  public dispose(): void {
    this.object.clear();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.seaTexture.dispose();
  }
}
