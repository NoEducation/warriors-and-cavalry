// Who a computer player fights. The one place that decides it.
import type { World } from '../sim/world';

/** Every slot of another team still in the match, ascending. */
export function enemiesOf(world: World, slot: number): readonly number[] {
  const out = world.outcome.out;
  return world.players.filter((other) => !world.allied(other, slot) && !out.includes(other));
}
