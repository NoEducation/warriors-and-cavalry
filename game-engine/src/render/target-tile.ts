// Where a unit aims: the centre of the unit, worker or building it goes for.
import { OBJECT_KINDS } from '../sim/object-kind';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';

/** The centre (x, z as x, y) of what `unit` goes for: a unit's or peasant's tile, a building's footprint; else null. */
export function targetTile(world: World, unit: UnitView): { x: number; y: number } | null {
  const target = unit.target;
  if (!target) return null;
  if (target.type === 'building') {
    const object = world.objectById(target.id);
    if (!object) return null;
    const { width, height } = OBJECT_KINDS[object.kind];
    return { x: object.tx + width / 2, y: object.ty + height / 2 };
  }
  const other = target.type === 'unit' ? world.unitById(target.id) : world.peasantById(target.id);
  return other ? { x: other.tx + 0.5, y: other.ty + 0.5 } : null;
}
