import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { groundAt } from '../src/render/ground-height-at';
import { HOME_RING_CONFIG, HomeAreaLayer } from '../src/render/home-area-layer';
import { GameMap } from '../src/sim/game-map';
import { ALL_SEEN } from '../src/sim/sight';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';
import { PLAYER_COLORS } from '../src/render/player-colors';
import { matchSetup, MATCH_SIZE, warWorld } from './match-world';

/** A 128 x 128 grass map rising gently towards +x and +y, so the rings must follow the ground. */
function slopedWorld(withMatch: boolean): World {
  const stride = MATCH_SIZE + 1;
  const heights = Float32Array.from({ length: stride * stride }, (_, i) => (i % stride) * 0.02 + Math.floor(i / stride) * 0.01);
  const map = new GameMap(MATCH_SIZE, MATCH_SIZE, 1, heights, new Uint8Array(MATCH_SIZE * MATCH_SIZE).fill(TileType.Grass));
  return new World(map, undefined, withMatch ? matchSetup() : null);
}

function rings(layer: HomeAreaLayer): THREE.Mesh[] {
  return layer.object.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh);
}

describe('HomeAreaLayer', () => {
  it("draws each ring in its slot's colour in a war match", () => {
    const layer = new HomeAreaLayer(warWorld());
    const colours = rings(layer).map((m) => (m.material as THREE.MeshBasicMaterial).color.getHex());
    expect(colours).toEqual([0, 1].map((slot) => new THREE.Color(PLAYER_COLORS[slot].banner).getHex()));
    layer.dispose();
  });

  it('draws one ring per home area, just outside its edge tiles, lying on the ground', () => {
    const world = slopedWorld(true);
    const layer = new HomeAreaLayer(world);
    const meshes = rings(layer);
    expect(meshes).toHaveLength(2);
    world.homeAreas.forEach((area, i) => {
      const position = meshes[i].geometry.getAttribute('position');
      const cx = area.cx + 0.5;
      const cz = area.cy + 0.5;
      for (let v = 0; v < position.count; v++) {
        const x = position.getX(v);
        const z = position.getZ(v);
        const d = Math.hypot(x - cx, z - cz);
        // Centred half a tile outside the radius (the outer edge of the edge tiles), wide enough to see from afar.
        expect(Math.abs(d - (area.radius + 0.5))).toBeLessThanOrEqual(HOME_RING_CONFIG.width / 2 + 1e-4);
        expect(HOME_RING_CONFIG.width).toBeGreaterThanOrEqual(0.8);
        expect(position.getY(v)).toBeCloseTo(groundAt(world.map, x, z) + HOME_RING_CONFIG.lift, 4);
      }
    });
  });

  it('draws nothing for a world without a match', () => {
    expect(rings(new HomeAreaLayer(slopedWorld(false)))).toHaveLength(0);
  });

  it('shows the own ring brighter during the opening than after it', () => {
    const world = slopedWorld(true);
    const layer = new HomeAreaLayer(world);
    layer.update(world);
    const own = rings(layer)[0].material as THREE.MeshBasicMaterial;
    const during = own.opacity;
    world.apply({ type: 'placeBuilding', kind: 2, tx: 22, ty: 22 });
    expect(world.opening?.phase).toBe('playing');
    layer.update(world);
    expect(own.opacity).toBeLessThan(during);
    expect(own.opacity).toBeCloseTo(HOME_RING_CONFIG.settledOpacity, 5);
  });

  it("follows an area that grows, but an enemy's only once its middle is in sight", () => {
    const world = warWorld();
    let spied = false;
    const layer = new HomeAreaLayer(world, { ...ALL_SEEN, seesFigure: (owner) => owner === 0 || spied });
    const reach = (i: number): number => {
      const position = rings(layer)[i].geometry.getAttribute('position');
      const { cx, cy } = world.homeAreas[i];
      return Math.hypot(position.getX(0) - cx - 0.5, position.getZ(0) - cy - 0.5) + HOME_RING_CONFIG.width / 2 - 0.5;
    };
    for (const [slot, at] of [[0, 22], [1, 92]] as const) {
      expect(world.apply({ type: 'upgradeKeep', objectId: world.objectAt(at, at)!.id }, slot)).toMatchObject({ ok: true });
    }
    layer.update(world);
    expect(reach(0)).toBeCloseTo(36, 3);
    expect(reach(1)).toBeCloseTo(24, 3);
    spied = true;
    layer.update(world);
    expect(reach(1)).toBeCloseTo(36, 3);
  });

  it('frees its geometries and materials on dispose', () => {
    const layer = new HomeAreaLayer(slopedWorld(true));
    const [mesh] = rings(layer);
    let freed = 0;
    mesh.geometry.addEventListener('dispose', () => freed++);
    (mesh.material as THREE.Material).addEventListener('dispose', () => freed++);
    layer.dispose();
    expect(freed).toBe(2);
  });
});
