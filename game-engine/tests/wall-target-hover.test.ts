import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { WallTargetHover } from '../src/game/wall-target-hover';
import type { Pointer } from '../src/input/pointer';
import { TileHighlight } from '../src/render/tile-highlight';
import { TilePicker } from '../src/render/tile-picker';
import { walkHeight } from '../src/render/walk-height';
import { WALL_TARGET_CONFIG, WallTargetHighlight } from '../src/render/wall-target-highlight';
import { Footprint } from '../src/sim/footprint';
import { ObjectKind } from '../src/sim/object-kind';
import type { TileCoord } from '../src/sim/tile-coord';
import { UnitKind } from '../src/sim/unit-kind';
import type { World } from '../src/sim/world';
import { combatWorld } from './combat-world';
import { warWorld } from './match-world';

/** What the player sees of the hover: the order's target, the rings and outline up there, and the plain tile outline. */
interface Shown {
  readonly target: TileCoord | null;
  readonly shown: boolean;
  readonly rings: number;
  readonly color: number;
  readonly plainOutline: boolean;
}

/** Hovers the middle of tile (tx, ty) of `world` from above with `unitIds` selected. */
function hover(world: World, tx: number, ty: number, unitIds: readonly number[]): Shown {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
  camera.position.set(tx + 0.5, walkHeight(world, tx, ty) + 15, ty + 8);
  camera.lookAt(tx + 0.5, walkHeight(world, tx, ty), ty + 0.5);
  camera.updateMatrixWorld();
  const pointer = { ndc: new THREE.Vector2(0, 0) } as unknown as Pointer;
  const highlight = new WallTargetHighlight();
  const outline = new TileHighlight();
  outline.showFootprint(world.map, new Footprint(tx, ty, 1, 1));
  const target = new WallTargetHover(pointer, new TilePicker(), highlight, outline, () => unitIds);
  target.update(camera, world);
  const rings = highlight.object.getObjectByName('wall-target-rings') as THREE.InstancedMesh;
  const line = highlight.object.getObjectByName('wall-target-outline') as THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  return { target: target.target, shown: highlight.object.visible, rings: rings.count, color: line.material.color.getHex(), plainOutline: outline.object.visible };
}

describe('WallTargetHover', () => {
  it('rings one spot on the keep roof for each selected soldier on foot', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    const ids = [UnitKind.Archer, UnitKind.Spearman, UnitKind.MountedKnight].map((kind, i) => world.spawnUnit(0, kind, 4, 4 + i).id);
    expect(hover(world, 12, 12, ids)).toEqual({ target: { tx: 12, ty: 12 }, shown: true, rings: 2, color: WALL_TARGET_CONFIG.outline, plainOutline: false });
  });

  it('shows nothing up there for horsemen alone, or with nobody selected', () => {
    const world = combatWorld();
    world.spawn(ObjectKind.Keep, 10, 10);
    const rider = world.spawnUnit(0, UnitKind.MountedKnight, 4, 4).id;
    for (const ids of [[rider], []]) expect(hover(world, 12, 12, ids)).toMatchObject({ shown: false, plainOutline: true });
  });

  it('outlines an enemy keep in red, with no spots on it', () => {
    const world = warWorld();
    const keep = [...world.objects()].find((o) => o.kind === ObjectKind.Keep && o.owner === 1)!;
    const archer = world.spawnUnit(0, UnitKind.Archer, keep.tx - 4, keep.ty).id;
    expect(hover(world, keep.tx + 2, keep.ty + 2, [archer])).toMatchObject({ shown: true, rings: 0, color: WALL_TARGET_CONFIG.attack });
  });
});
