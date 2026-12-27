import { HOME_AREA_CONFIG } from './home-area-config';

/** Who something belongs to: a player slot 0–3, or the raiders. */
export type Owner = number;

/** The owner of the raiders: no player slot. */
export const RAIDERS: Owner = 255;

/** Whether two owners are the same or on one team; see `Teams.allied`. */
export type Allied = (a: Owner | undefined, b: Owner | undefined) => boolean;

/** Whether `value` names a player slot: a safe integer in [0, HOME_AREA_CONFIG.maxSlots). */
export function isPlayerSlot(value: unknown): value is Owner {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value < HOME_AREA_CONFIG.maxSlots;
}
