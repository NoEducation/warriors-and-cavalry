// The home areas of a match as they are now: each grows with its player's Keep, and says where buildings may stand.
import type { Footprint } from './footprint';
import { footprintInside, footprintTouches, type HomeArea } from './home-area';
import type { ObjectKindInfo } from './object-kind';
import type { PlacementFailure } from './world-command';

export class HomeAreas {
  private areas: readonly HomeArea[];

  /** The areas `start` in slot order, at the size they have before any Keep is upgraded. Create once per match. */
  public constructor(private readonly start: readonly HomeArea[]) {
    this.areas = start;
  }

  /** Every slot's area in slot order. The same array until an area changes size, so a cache can compare it. */
  public get all(): readonly HomeArea[] {
    return this.areas;
  }

  /** Makes the area of `slot` reach `growth` tiles past its starting radius. Call whenever its best Keep changes. */
  public fit(slot: number, growth: number): void {
    const radius = (this.start.find((area) => area.slot === slot)?.radius ?? 0) + growth;
    if (!this.areas.some((area) => area.slot === slot && area.radius !== radius)) return;
    this.areas = this.areas.map((area) => (area.slot === slot ? { ...area, radius } : area));
  }

  /**
   * Why `slot` may not cover `footprint` with a building of kind `info`: a home building not wholly in the slot's own
   * area (`OutsideHomeArea`), a gathering building touching another slot's area (`InOtherHomeArea`); else null.
   */
  public failure(info: ObjectKindInfo, footprint: Footprint, slot: number): PlacementFailure | null {
    if (!info.gathering) {
      const own = this.areas.find((area) => area.slot === slot);
      return own && footprintInside(own, footprint) ? null : 'OutsideHomeArea';
    }
    const other = this.areas.some((area) => area.slot !== slot && footprintTouches(area, footprint));
    return other ? 'InOtherHomeArea' : null;
  }
}
