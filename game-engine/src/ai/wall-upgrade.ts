// Bettering a finished castle: the computer upgrades its Keep, researches defences and raises its walls to the best it knows.
import type { EconomyView } from '../sim/economy';
import { KEEP_CONFIG } from '../sim/keep-config';
import { TECHNOLOGIES, type Technology } from '../sim/technology';
import { bestWall, canRaiseWall, type WallKind } from '../sim/wall-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import type { RealmSnapshot } from './realm-snapshot';

/** The best wall `slot` may build now. */
export function knownWall(world: World, slot: number): WallKind {
  const research = world.researchOf(slot);
  return bestWall((kind) => research?.canBuild(kind) ?? false);
}

/**
 * The next step toward a better castle once it stands, or null while there is none or it cannot be paid: raising a line of
 * `lines` to the best wall it knows, the Keep's upgrade, then the next of `studies`. Call once per think.
 */
export function wallUpgrade(
  world: World,
  snapshot: RealmSnapshot,
  economy: EconomyView,
  lines: readonly (readonly TileCoord[])[],
  studies: readonly Technology[],
): WorldCommand | null {
  const { slot, keep } = snapshot;
  const research = world.researchOf(slot);
  if (research === null || keep === null) return null;
  const raising = raise(world, slot, lines);
  if (raising !== null) return raising;
  if (research.current !== null) return null;
  if (!research.open) return economy.canAfford(KEEP_CONFIG.cost) ? { type: 'upgradeKeep', objectId: keep.id } : null;
  const technology = studies.find((study) => !research.finished.includes(study));
  return technology !== undefined && economy.canAfford(TECHNOLOGIES[technology].cost) ? { type: 'research', technology } : null;
}

/** A line of the best known wall along the first of `lines` with a lower wall of `slot`, if some of it can be raised now. */
function raise(world: World, slot: number, lines: readonly (readonly TileCoord[])[]): WorldCommand | null {
  const kind = knownWall(world, slot);
  for (const line of lines) {
    const [from, to] = [line[0]!, line.at(-1)!];
    const lower = line.some(({ tx, ty }) => {
      const object = world.objectAt(tx, ty);
      return object !== undefined && object.owner === slot && canRaiseWall(object.kind, kind);
    });
    if (!lower) continue;
    if (world.previewWallLine(kind, from, to, slot).placedCount === 0) return null;
    return { type: 'placeWallLine', kind, fromTx: from.tx, fromTy: from.ty, toTx: to.tx, toTy: to.ty };
  }
  return null;
}
