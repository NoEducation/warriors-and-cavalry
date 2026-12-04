import { describe, expect, it } from 'vitest';
import { RAIDERS } from '../src/sim/owner';
import { markColor, MINIMAP_MARKS } from '../src/ui/minimap-colors';

describe('markColor', () => {
  it("gives each slot its colour in a war match, the raiders theirs, and the base otherwise", () => {
    expect(markColor(1, true, MINIMAP_MARKS.building)).toBe(MINIMAP_MARKS.slots[1]);
    expect(markColor(0, true, MINIMAP_MARKS.soldier)).toBe(MINIMAP_MARKS.slots[0]);
    expect(markColor(RAIDERS, true, MINIMAP_MARKS.soldier)).toBe(MINIMAP_MARKS.raider);
    expect(markColor(RAIDERS, false, MINIMAP_MARKS.soldier)).toBe(MINIMAP_MARKS.raider);
    expect(markColor(1, false, MINIMAP_MARKS.building)).toBe(MINIMAP_MARKS.building);
    expect(markColor(undefined, true, MINIMAP_MARKS.building)).toBe(MINIMAP_MARKS.building);
    expect(new Set(MINIMAP_MARKS.slots).size).toBe(4);
  });
});
