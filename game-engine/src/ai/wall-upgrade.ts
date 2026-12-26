// Bettering a finished wall ring: the computer upgrades its Keep, researches high walls and raises its low walls to them.
import type { EconomyView } from '../sim/economy';
import { KEEP_CONFIG } from '../sim/keep-config';
import { ObjectKind } from '../sim/object-kind';
import { TECHNOLOGIES, Technology } from '../sim/technology';
import { bestWall, canRaiseWall, type WallKind } from '../sim/wall-kind';
import { wallLineTiles } from '../sim/wall-line';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import type { RealmSnapshot } from './realm-snapshot';
import type { WallRing } from './wall-ring';

/** The best wall `slot` may build now. */
export function knownWall(world: World, slot: number): WallKind {
  const research = world.researchOf(slot);
  return bestWall((kind) => research?.canBuild(kind) ?? false);
}

/**
 * The next step toward better walls on the standing `ring`, or null while there is none or it cannot be paid: the
 * Keep's upgrade, high walls, then raising a side at a time. Call once per think, once every side stands.
 */
export function wallUpgrade(world: World, snapshot: RealmSnapshot, economy: EconomyView, ring: WallRing): WorldCommand | null {
  const { slot, keep } = snapshot;
  const research = world.researchOf(slot);
  if (research === null || keep === null) return null;
  if (research.canBuild(ObjectKind.Wall)) return raise(world, slot, ring);
  if (research.current !== null) return null;
  if (!research.open) return economy.canAfford(KEEP_CONFIG.cost) ? { type: 'upgradeKeep', objectId: keep.id } : null;
  const technology = Technology.HighWalls;
  return economy.canAfford(TECHNOLOGIES[technology].cost) ? { type: 'research', technology } : null;
}

/** A line of the best known wall along the first side of `ring` with a lower wall of `slot`, if some of it can be raised now. */
function raise(world: World, slot: number, ring: WallRing): WorldCommand | null {
  const kind = knownWall(world, slot);
  for (const { from, to } of ring.sides()) {
    const lower = wallLineTiles(from, to).some(({ tx, ty }) => {
      const object = world.objectAt(tx, ty);
      return object !== undefined && object.owner === slot && canRaiseWall(object.kind, kind);
    });
    if (!lower) continue;
    if (world.previewWallLine(kind, from, to, slot).placedCount === 0) return null;
    return { type: 'placeWallLine', kind, fromTx: from.tx, fromTy: from.ty, toTx: to.tx, toTy: to.ty };
  }
  return null;
}
