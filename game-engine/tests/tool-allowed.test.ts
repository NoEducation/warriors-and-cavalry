import { describe, expect, it } from 'vitest';
import { ObjectKind } from '../src/sim/object-kind';
import type { OpeningView } from '../src/sim/opening';
import { toolAllowed } from '../src/ui/tool-allowed';

const KEEP = { type: 'build', kind: ObjectKind.Keep } as const;
const HOVEL = { type: 'build', kind: ObjectKind.Hovel } as const;
const DEMOLISH = { type: 'demolish' } as const;

function view(phase: OpeningView['phase'], placed = [false, false, false]): OpeningView {
  return { phase, ticksLeft: 100, placed };
}

describe('toolAllowed', () => {
  it('allows only the opening buildings not yet placed, and demolish, during the opening', () => {
    expect(toolAllowed(KEEP, view('opening'))).toBe(true);
    expect(toolAllowed(KEEP, view('opening', [true, false, false]))).toBe(false);
    expect(toolAllowed(HOVEL, view('opening'))).toBe(false);
    expect(toolAllowed(DEMOLISH, view('opening'))).toBe(true);
  });

  it('allows everything while playing or without a match, and nothing once lost', () => {
    expect(toolAllowed(HOVEL, view('playing'))).toBe(true);
    expect(toolAllowed(HOVEL, null)).toBe(true);
    expect(toolAllowed(KEEP, view('lost'))).toBe(false);
    expect(toolAllowed(DEMOLISH, view('lost'))).toBe(false);
  });
});
