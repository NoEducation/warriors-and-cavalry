// The tool sounds of peasants at work: the axe of a chopping woodcutter, the pick at a quarry or mine, the hammer
// of a smith on the anvil, the hoe on a farm, each when the drawn tool comes down.
import { workPhase, workStrikesBetween } from '../render/peasant-pose';
import { ObjectKind } from '../sim/object-kind';
import type { PeasantView } from '../sim/peasant-view';
import type { World } from '../sim/world';
import { SoundCue } from './sound-cue';
import type { SoundEvent } from './sound-event';

/** The tool sound of a worker at each kind of workplace; kinds not listed work quietly. */
const TOOL_CUES: ReadonlyMap<ObjectKind, SoundCue> = new Map<ObjectKind, SoundCue>([
  [ObjectKind.Quarry, SoundCue.Pick],
  [ObjectKind.IronMine, SoundCue.Pick],
  [ObjectKind.Blacksmith, SoundCue.Hammer],
  [ObjectKind.Armourer, SoundCue.Hammer],
  [ObjectKind.WheatFarm, SoundCue.Hoe],
]);

export class WorkerSounds {
  /**
   * Adds to `out` one tool sound for each peasant of `world` whose tool came down between `fromSeconds` (excluded)
   * and `toSeconds` (included) of game time. Call once per update with the seconds since the last one.
   */
  public collect(world: World, fromSeconds: number, toSeconds: number, out: SoundEvent[]): void {
    for (const peasant of world.peasants()) {
      const cue = this.cueOf(world, peasant);
      if (cue === null || workStrikesBetween(fromSeconds, toSeconds, workPhase(peasant.id)) === 0) continue;
      out.push({ cue, at: { x: peasant.tx + 0.5, z: peasant.ty + 0.5 }, delaySeconds: 0 });
    }
  }

  /** The sound `peasant`'s tool makes now; null when it is not swinging one. */
  private cueOf(world: World, peasant: PeasantView): SoundCue | null {
    if (peasant.state === 'chopping') return SoundCue.Axe;
    if (peasant.state !== 'working' || peasant.waitTicks !== 0 || peasant.load) return null;
    const workplace = world.objectById(peasant.workplaceId);
    return workplace ? (TOOL_CUES.get(workplace.kind) ?? null) : null;
  }
}
