// The sketched chart of a map as a texture for the fog shader: distance to the coast (red) and share of rock (green).
import * as THREE from 'three';
import { SKETCH_CONFIG, type SketchChart } from '../../sim/sketch-chart';

/** Packs `chart` into bytes: the coast's distance from [-maxDistance, maxDistance] and the rock's share from [0, 1]. Pure. */
export function encodeChart(chart: SketchChart): Uint8Array {
  const { coast, rock } = chart;
  const data = new Uint8Array(coast.length * 2);
  for (let i = 0; i < coast.length; i++) {
    data[i * 2] = Math.round((coast[i] / SKETCH_CONFIG.maxDistance / 2 + 0.5) * 255);
    data[i * 2 + 1] = Math.round(rock[i] * 255);
  }
  return data;
}

/** The texture of `chart`; the caller disposes it. */
export function chartTexture(chart: SketchChart): THREE.DataTexture {
  const texture = new THREE.DataTexture(encodeChart(chart), chart.width, chart.height, THREE.RGFormat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
