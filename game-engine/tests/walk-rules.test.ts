import { describe, expect, it } from 'vitest';
import { canStep, isTopLevel, WalkClass, WalkMode } from '../src/sim/walk-rules';

const { Blocked, Ground, Stairs, Top } = WalkClass;
const MODES = [WalkMode.Ground, WalkMode.Climb];

/** A straight step from `from` to `to` in `mode`. */
const straight = (from: WalkClass, to: WalkClass, mode: WalkMode): boolean => canStep(from, to, false, Ground, Ground, mode);

describe('canStep', () => {
  it('walks between ground and stairs in every mode, straight and diagonally past open sides', () => {
    for (const mode of MODES) {
      for (const [a, b] of [[Ground, Ground], [Ground, Stairs], [Stairs, Ground]] as const) {
        expect(straight(a, b, mode)).toBe(true);
        expect(canStep(a, b, true, Ground, Stairs, mode)).toBe(true);
      }
    }
  });

  it('never cuts a corner on the ground past a blocked or wall-top side', () => {
    for (const side of [Blocked, Top]) expect(canStep(Ground, Ground, true, side, Ground, WalkMode.Climb)).toBe(false);
  });

  it('never steps onto a blocked tile', () => {
    for (const mode of MODES) for (const from of [Ground, Stairs, Top]) expect(straight(from, Blocked, mode)).toBe(false);
  });

  it('climbs from stairs onto a wall top only in Climb mode, and only straight', () => {
    expect(straight(Stairs, Top, WalkMode.Climb)).toBe(true);
    expect(straight(Stairs, Top, WalkMode.Ground)).toBe(false);
    expect(canStep(Stairs, Top, true, Top, Stairs, WalkMode.Climb)).toBe(false);
  });

  it('never climbs from the ground straight onto a wall top', () => {
    for (const mode of MODES) expect(straight(Ground, Top, mode)).toBe(false);
  });

  it('walks along the wall top in every mode, diagonally whatever the sides', () => {
    for (const mode of MODES) {
      expect(straight(Top, Top, mode)).toBe(true);
      expect(canStep(Top, Top, true, Blocked, Ground, mode)).toBe(true);
    }
  });

  it('comes down a stair from the wall top in every mode, only straight', () => {
    for (const mode of MODES) {
      expect(straight(Top, Stairs, mode)).toBe(true);
      expect(canStep(Top, Stairs, true, Top, Ground, mode)).toBe(false);
    }
  });

  it('cannot step off a wall onto ground', () => {
    expect(straight(Top, Ground, WalkMode.Ground)).toBe(false);
    expect(straight(Top, Ground, WalkMode.Climb)).toBe(false);
  });

  it('walks off a tile built over as if it were ground', () => {
    expect(straight(Blocked, Ground, WalkMode.Ground)).toBe(true);
    expect(straight(Blocked, Top, WalkMode.Climb)).toBe(false);
  });
});

describe('canStep with lookouts (towers and the keep roof)', () => {
  const { Lookout } = WalkClass;

  it('climbs only from stairs straight into a lookout only in Climb mode', () => {
    for (const from of [Ground, Stairs]) {
      expect(straight(from, Lookout, WalkMode.Climb)).toBe(from === Stairs);
      expect(straight(from, Lookout, WalkMode.Ground)).toBe(false);
      expect(canStep(from, Lookout, true, Ground, Ground, WalkMode.Climb)).toBe(false);
    }
  });

  it('walks between a lookout and the wall walk in every mode', () => {
    for (const mode of MODES) {
      expect(straight(Lookout, Top, mode)).toBe(true);
      expect(straight(Top, Lookout, mode)).toBe(true);
      expect(straight(Lookout, Lookout, mode)).toBe(true);
    }
  });

  it('cannot descend from a lookout straight onto the ground in every mode', () => {
    for (const mode of MODES) {
      expect(straight(Lookout, Ground, mode)).toBe(false);
      expect(canStep(Lookout, Ground, true, Ground, Ground, mode)).toBe(false);
    }
  });

  it('enters a keep from the ground only at its door, straight and in Climb mode, and leaves it there in every mode', () => {
    const { KeepDoor, KeepRoof } = WalkClass;
    for (const side of [Ground, Stairs]) {
      expect(straight(side, KeepDoor, WalkMode.Climb)).toBe(true);
      expect(straight(side, KeepDoor, WalkMode.Ground)).toBe(false);
      expect(straight(side, KeepRoof, WalkMode.Climb)).toBe(false);
      expect(canStep(side, KeepDoor, true, Ground, Ground, WalkMode.Climb)).toBe(false);
      for (const mode of MODES) {
        expect(straight(KeepDoor, side, mode)).toBe(true);
        expect(straight(KeepRoof, side, mode)).toBe(false);
        expect(canStep(KeepDoor, side, true, Ground, Ground, mode)).toBe(false);
      }
    }
  });

  it('walks over a keep roof, but never between it and a wall or tower beside it', () => {
    const { KeepDoor, KeepRoof } = WalkClass;
    for (const mode of MODES) {
      for (const [a, b] of [[KeepDoor, KeepRoof], [KeepRoof, KeepDoor], [KeepRoof, KeepRoof]] as const) expect(straight(a, b, mode)).toBe(true);
      for (const keep of [KeepDoor, KeepRoof]) {
        for (const wall of [Top, Lookout]) expect(straight(keep, wall, mode) || straight(wall, keep, mode)).toBe(false);
      }
    }
  });

  it('tells lookouts, keeps and wall tops as the top level', () => {
    expect([Blocked, Ground, Stairs, Top, Lookout, WalkClass.KeepRoof, WalkClass.KeepDoor].map(isTopLevel)).toEqual([false, false, false, true, true, true, true]);
  });
});
