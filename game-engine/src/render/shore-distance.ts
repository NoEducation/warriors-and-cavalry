// How far every corner of the map is from the nearest land, so breakers can follow the coast in lines of even width.
import type { GameMap } from '../sim/game-map';

/** One step to a neighbouring corner already visited, and its length. */
type Step = readonly [dx: number, dy: number, length: number];
const DOWN: readonly Step[] = [[-1, 0, 1], [0, -1, 1], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2]];
const UP: readonly Step[] = [[1, 0, 1], [0, 1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2]];

/**
 * Distance in world units from each corner of `map` to the waterline at `seaLevel`, at most `far`; 0 on land. Next to
 * land it is measured to the point where the ground meets the sea, so it runs smoothly. Pure; one pass each way.
 */
export function shoreDistances(map: GameMap, seaLevel: number, far: number): Float32Array {
  const [columns, rows] = [map.width + 1, map.height + 1];
  const { heights } = map;
  const distances = new Float32Array(columns * rows);
  for (let i = 0; i < distances.length; i++) distances[i] = heights[i] >= seaLevel ? 0 : far;
  const relax = (cx: number, cy: number, steps: readonly Step[]): void => {
    const here = cy * columns + cx;
    const depth = seaLevel - heights[here];
    if (depth <= 0) return;
    for (const [dx, dy, length] of steps) {
      const [nx, ny] = [cx + dx, cy + dy];
      if (nx < 0 || ny < 0 || nx >= columns || ny >= rows) continue;
      const there = ny * columns + nx;
      const above = heights[there] - seaLevel;
      const way = above >= 0 ? length * (depth / (depth + above)) : distances[there] + length;
      if (way < distances[here]) distances[here] = way;
    }
  };
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < columns; cx++) relax(cx, cy, DOWN);
  for (let cy = rows - 1; cy >= 0; cy--) for (let cx = columns - 1; cx >= 0; cx--) relax(cx, cy, UP);
  return distances;
}
