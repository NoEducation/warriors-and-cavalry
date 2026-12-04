import { describe, expect, it } from 'vitest';
import { minimapWindow, nextZoom } from '../src/ui/minimap-math';

describe('minimapWindow', () => {
  it('shows the whole map at 1x', () => {
    expect(minimapWindow(512, 512, 1, 100, 300)).toEqual({ x0: 0, y0: 0, size: 512 });
  });

  it('centres a smaller window on the focus at higher zoom, kept inside the map', () => {
    expect(minimapWindow(512, 512, 4, 256, 256)).toEqual({ x0: 192, y0: 192, size: 128 });
    expect(minimapWindow(512, 512, 2, 10, 500)).toEqual({ x0: 0, y0: 256, size: 256 });
  });

  it('fits a non-square map by its larger side', () => {
    expect(minimapWindow(200, 100, 1, 0, 0)).toEqual({ x0: 0, y0: -50, size: 200 });
  });
});

describe('nextZoom', () => {
  it('steps through 1, 2 and 4, stopping at the ends', () => {
    expect(nextZoom(1, 1)).toBe(2);
    expect(nextZoom(2, 1)).toBe(4);
    expect(nextZoom(4, 1)).toBe(4);
    expect(nextZoom(2, -1)).toBe(1);
    expect(nextZoom(1, -1)).toBe(1);
  });
});
