// Player-facing text for the population and a production building's state. No DOM.
import type { TextPick } from '../i18n/messages';
import type { PopulationSummary } from '../sim/population';
import type { ProductionStatus } from '../sim/production';

/** `3/8`: workers over the worker limit the homes give; the resource bar's peasant slot. */
export function peasantCountText(population: PopulationSummary): string {
  return `${population.count}/${population.housing}`;
}

/** `worker on the way`: what the HUD shows for a production building in `status`. */
export function productionStatusText(status: ProductionStatus): TextPick {
  return (m) => m.hud.production[status];
}
