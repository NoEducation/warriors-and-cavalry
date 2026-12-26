// Raises castles and armies on the stage with the game's own commands.
import { ObjectKind as K, OBJECT_KINDS } from '../../../game-engine/src/sim/object-kind';
import type { UnitKind } from '../../../game-engine/src/sim/unit-kind';
import type { World } from '../../../game-engine/src/sim/world';
import { enrich } from './stage';

export const log: string[] = [];

/** Fells every tree and stump in the box, so a castle fits. */
export function clear(world: World, x0: number, y0: number, x1: number, y1: number): void {
  const doomed = [...world.objects()].filter((o) => (o.kind === K.Tree || o.kind === K.Stump) && o.tx >= x0 && o.tx <= x1 && o.ty >= y0 && o.ty <= y1);
  for (const o of doomed) (world as never as { lifecycle: { remove(o: unknown): void } }).lifecycle.remove(o);
}

export function put(world: World, slot: number, kind: K, tx: number, ty: number, facing?: 'north' | 'east' | 'south' | 'west'): number {
  enrich(world, slot);
  const { width, height } = OBJECT_KINDS[kind];
  clear(world, tx - 1, ty - 1, tx + width, ty + height);
  const r = world.apply({ type: 'placeBuilding', kind, tx, ty, ...(facing ? { facing } : {}) }, slot);
  if (!r.ok) { log.push(`${kind}@${tx},${ty}: ${r.reason}`); return 0; }
  return r.object.id;
}

export function wall(world: World, slot: number, x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  const [dx, dy] = [Math.sign(x1 - x0), Math.sign(y1 - y0)];
  clear(world, Math.min(x0, x1) - 1, Math.min(y0, y1) - 1, Math.max(x0, x1) + 1, Math.max(y0, y1) + 1);
  for (let i = 0; i <= n; i++) {
    enrich(world, slot);
    const [tx, ty] = [x0 + dx * i, y0 + dy * i];
    if (world.objectAt(tx, ty)) continue;
    const r = world.apply({ type: 'placeWallLine', kind: K.LowWall, fromTx: tx, fromTy: ty, toTx: tx, toTy: ty }, slot);
    if (!r.ok) log.push(`wall@${tx},${ty}: ${r.reason}`);
  }
}

export interface Step { readonly name: string; readonly run: () => void }

/** The steps that raise a walled castle of half-width `h` round (cx, cy), its Gate and main Towers to the east. */
export function castleSteps(world: World, slot: number, cx: number, cy: number, h: number): Step[] {
  const p = (kind: K, dx: number, dy: number, facing?: 'east' | 'north' | 'south' | 'west') => (): void => { put(world, slot, kind, cx + dx, cy + dy, facing); };
  return [
    { name: 'keep', run: () => { const id = put(world, slot, K.Keep, cx - 2, cy - 2, 'east'); enrich(world, slot); world.apply({ type: 'upgradeKeep', objectId: id }, slot); } },
    { name: 'homes', run: () => { p(K.Hovel, -h + 2, -h + 2)(); p(K.Hovel, -h + 5, -h + 2)(); p(K.Hovel, -h + 2, -h + 5)(); } },
    { name: 'homes2', run: () => { p(K.Hovel, -h + 2, h - 4)(); p(K.Hovel, -h + 5, h - 4)(); p(K.Blacksmith, h - 6, h - 4)(); } },
    { name: 'barracks', run: () => { p(K.Barracks, h - 6, -h + 2)(); p(K.Armourer, 0, h - 4)(); } },
    { name: 'towersE', run: () => { p(K.Tower, h, -h - 1)(); p(K.Tower, h, h)(); } },
    { name: 'gate', run: () => { p(K.Gate, h, 0, 'east')(); p(K.Tower, h, -3)(); p(K.Tower, h, 2)(); } },
    { name: 'wallE', run: () => { wall(world, slot, cx + h, cy - h + 1, cx + h, cy - 1); wall(world, slot, cx + h, cy + 1, cx + h, cy + h - 1); } },
    { name: 'towersW', run: () => { p(K.Tower, -h - 1, -h - 1)(); p(K.Tower, -h - 1, h)(); } },
    { name: 'wallS', run: () => wall(world, slot, cx + h - 1, cy + h, cx - h + 1, cy + h) },
    { name: 'wallN', run: () => wall(world, slot, cx + h - 1, cy - h, cx - h + 1, cy - h) },
    { name: 'wallW', run: () => wall(world, slot, cx - h, cy + h - 1, cx - h, cy - h + 1) },
    { name: 'stairs', run: () => { p(K.Stairs, h - 1, -5)(); p(K.Stairs, h - 1, 5)(); } },
  ];
}

/** A block of `cols` by `rows` soldiers of `kind`, its first soldier on (tx, ty), `gap` tiles apart. */
export function block(world: World, owner: number, kind: UnitKind, tx: number, ty: number, cols: number, rows: number, gap = 1): number[] {
  const ids: number[] = [];
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) ids.push(world.spawnUnit(owner, kind, tx + c * gap, ty + r * gap).id);
  return ids;
}
