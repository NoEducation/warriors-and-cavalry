// The match's rules on top of the building rules: home buildings stay in the player's own home area, gathering
// buildings keep out of other players' areas. Without a match setup, nothing is restricted.
import type { Footprint } from './Footprint';
import { footprintInside, footprintTouches, type HomeArea } from './homeArea';
import type { MatchSetup } from './MatchSetup';
import type { ObjectKindInfo } from './ObjectKind';
import type { PlacementFailure } from './WorldCommand';

export class MatchRules {
  /** Rules for `setup`; null for a world without a match (tests, tools), where nothing is restricted. */
  public constructor(private readonly setup: MatchSetup | null) {}

  /** Every slot's home area in slot order; [] without a match. */
  public get homeAreas(): readonly HomeArea[] {
    return this.setup?.homeAreas ?? [];
  }

  /** The slot the player holds. */
  public get homeSlot(): number {
    return this.setup?.homeSlot ?? 0;
  }

  /**
   * Why a building of kind `info` may not cover `footprint` because of the home areas: a home building not wholly in
   * the own area (`OutsideHomeArea`), a gathering building touching another slot's area (`InOtherHomeArea`); else null.
   */
  public areaFailure(info: ObjectKindInfo, footprint: Footprint): PlacementFailure | null {
    if (!this.setup) return null;
    const { homeAreas, homeSlot } = this.setup;
    if (!info.gathering) {
      const own = homeAreas.find((area) => area.slot === homeSlot);
      return own && footprintInside(own, footprint) ? null : 'OutsideHomeArea';
    }
    const other = homeAreas.some((area) => area.slot !== homeSlot && footprintTouches(area, footprint));
    return other ? 'InOtherHomeArea' : null;
  }
}
