// Who a computer player fights. The one place that decides it, so teams can narrow it later.
import type { World } from '../sim/world';

/** Every other slot still in the match, ascending. */
export function enemiesOf(world: World, slot: number): readonly number[] {
  const out = world.outcome.out;
  return world.players.filter((other) => other !== slot && !out.includes(other));
}
