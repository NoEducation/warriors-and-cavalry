import { describe, expect, it } from 'vitest';
import { RaidAlert, type RaidWarningView } from '../src/game/raid-alert';
import { ObjectKind } from '../src/sim/object-kind';
import type { CompassName } from '../src/ui/compass-math';
import { combatWorld, place, runUntil } from './combat-world';

/** Records what the alert shows. */
class WarningRecorder implements RaidWarningView {
  public shown: { from: CompassName; raiders: number } | null = null;
  public angle = NaN;
  public show(from: CompassName, raiders: number): void {
    this.shown = { from, raiders };
  }
  public pointAt(angleDeg: number): void {
    this.angle = angleDeg;
  }
  public hide(): void {
    this.shown = null;
  }
}

describe('RaidAlert', () => {
  it('warns of a new wave from the side it comes from, turns the arrow with the camera, and hides after its time', () => {
    const world = combatWorld(160);
    place(world, ObjectKind.Keep, 78, 78);
    const recorder = new WarningRecorder();
    const alert = new RaidAlert(recorder, 12);
    alert.update(world, 0, 0);
    expect(recorder.shown).toBeNull();
    runUntil(world, () => world.raids.wave === 1, 4000);
    alert.update(world, 0, 1000);
    expect(recorder.shown?.raiders).toBe(world.raids.raidersAlive);
    const raider = [...world.units()][0];
    const dx = raider.tx - 80;
    const dy = raider.ty - 80;
    // The arrow points along the raiders' direction on screen; with the camera unturned, north is up.
    expect(recorder.angle).toBeCloseTo((Math.atan2(dx, -dy) * 180) / Math.PI, 0);
    alert.update(world, Math.PI / 2, 2000);
    expect(recorder.angle).not.toBeCloseTo((Math.atan2(dx, -dy) * 180) / Math.PI, 0);
    alert.update(world, 0, 1000 + 12_000);
    expect(recorder.shown).toBeNull();
  });
});
