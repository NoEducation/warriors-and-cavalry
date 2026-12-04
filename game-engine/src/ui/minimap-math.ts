// Which part of the map the minimap shows at each zoom. Pure math, no DOM.

/** The zoom levels the minimap steps through. */
export const MINIMAP_ZOOMS = [1, 2, 4] as const;

/** A square part of the map, in tiles: from (x0, y0), `size` tiles on each side. */
export interface MinimapWindow {
  readonly x0: number;
  readonly y0: number;
  readonly size: number;
}

/**
 * The square part of a `width` x `height` map shown at `zoom`: the larger side divided by the zoom, centred on
 * (cx, cy) and moved to stay inside the map; a side shorter than the window is centred in it.
 */
export function minimapWindow(width: number, height: number, zoom: number, cx: number, cy: number): MinimapWindow {
  const size = Math.max(width, height) / zoom;
  const place = (centre: number, extent: number): number =>
    extent <= size ? (extent - size) / 2 : Math.min(Math.max(centre - size / 2, 0), extent - size);
  return { x0: place(cx, width), y0: place(cy, height), size };
}

/** The zoom level one step in (`step` 1) or out (-1) from `zoom`, stopping at the first and last levels. */
export function nextZoom(zoom: number, step: number): number {
  const index = MINIMAP_ZOOMS.indexOf(zoom as (typeof MINIMAP_ZOOMS)[number]);
  const next = Math.min(Math.max(index + step, 0), MINIMAP_ZOOMS.length - 1);
  return MINIMAP_ZOOMS[next];
}
