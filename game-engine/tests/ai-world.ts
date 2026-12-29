// Test helper: a war world with trees, quarry ground and iron ore near slot 1's home, only slot 0's opening done.
import type { CommandSink, ComputerPlayer } from '../src/ai/computer-player';
import { Economy } from '../src/sim/economy';
import { GameMap } from '../src/sim/game-map';
import { ObjectKind } from '../src/sim/object-kind';
import { resources } from '../src/sim/resource-kind';
import { TileType } from '../src/sim/tiles';
import { World } from '../src/sim/world';
import { MATCH_SIZE, openSlotZero, warSetup } from './match-world';

/** How `aiWorld` differs from its default ground. */
export interface AiWorldOptions {
  readonly quarryGround?: boolean;
  readonly farmPatchOnly?: boolean;
  readonly forest?: boolean;
  /** The quarry ground lies at tx 110..115, ty 40..45 instead: 60 tiles from slot 1's home. */
  readonly farQuarry?: boolean;
}

/**
 * A war match on a flat map. Near slot 1's home (100, 100, radius 24): trees on every other tile of tx 84..90,
 * ty 112..118; quarry ground at tx 112..117, ty 84..89; iron ore at tx 80..83, ty 80..83. Slot 0's opening is done,
 * slot 1's is not. `quarryGround: false` leaves the quarry ground out, so no Quarry fits anywhere; `farmPatchOnly`
 * makes the ground Sand except a 6 × 6 Grass patch at tx 112..117, ty 112..117, the only place a Wheat farm fits.
 */
export function aiWorld(options: AiWorldOptions = {}): World {
  const { quarryGround = true, farmPatchOnly = false, forest = false, farQuarry = false } = options;
  const tiles = new Uint8Array(MATCH_SIZE * MATCH_SIZE).fill(farmPatchOnly ? TileType.Sand : TileType.Grass);
  const paint = (x0: number, x1: number, y0: number, y1: number, type: TileType): void => {
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) tiles[ty * MATCH_SIZE + tx] = type;
  };
  if (farmPatchOnly) paint(112, 117, 112, 117, TileType.Grass);
  if (farQuarry) paint(110, 115, 40, 45, TileType.Quarry);
  else if (quarryGround) paint(112, 117, 84, 89, TileType.Quarry);
  paint(80, 83, 80, 83, TileType.IronOre);
  const heights = new Float32Array((MATCH_SIZE + 1) * (MATCH_SIZE + 1));
  const map = new GameMap(MATCH_SIZE, MATCH_SIZE, 1, heights, tiles);
  const world = new World(map, new Economy(resources(100, 100, 100)), warSetup());
  const [x0, x1, y0, y1] = forest ? [66, 92, 104, 127] : [84, 90, 112, 118];
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) if ((tx + ty) % 2 === 0) world.spawn(ObjectKind.Tree, tx, ty);
  }
  return openSlotZero(world);
}

/** Runs `ticks` ticks of `world`, each preceded by every player's `beforeTick` with `inbox`, in the order given. */
export function runWithComputers(
  world: World,
  inbox: CommandSink,
  players: readonly ComputerPlayer[],
  ticks: number,
): void {
  for (let i = 0; i < ticks; i++) {
    for (const player of players) player.beforeTick(world, inbox);
    world.tick();
  }
}

/**
 * True when some access tile of `slot`'s Keep has a ground path (straight steps over `world.isWalkable` tiles; a Gate
 * is walkable) to a tile outside the slot's home area. Written apart from the computer's own check, as its oracle.
 */
export function keepReachesBorder(world: World, slot: number): boolean {
  const keep = [...world.objects()].find((o) => o.owner === slot && o.kind === ObjectKind.Keep);
  const area = world.homeAreas.find((a) => a.slot === slot);
  if (keep === undefined || area === undefined) return false;
  const key = (tx: number, ty: number): number => ty * world.map.width + tx;
  const queue = world.accessTiles(keep.id);
  const seen = new Set(queue.map((t) => key(t.tx, t.ty)));
  for (let head = 0; head < queue.length; head++) {
    const { tx, ty } = queue[head]!;
    const dx = tx - area.cx;
    const dy = ty - area.cy;
    if (dx * dx + dy * dy > area.radius * area.radius) return true;
    for (const [sx, sy] of [[0, -1], [-1, 0], [1, 0], [0, 1]] as const) {
      const [nx, ny] = [tx + sx, ty + sy];
      if (seen.has(key(nx, ny)) || !world.isWalkable(nx, ny)) continue;
      seen.add(key(nx, ny));
      queue.push({ tx: nx, ty: ny });
    }
  }
  return false;
}
