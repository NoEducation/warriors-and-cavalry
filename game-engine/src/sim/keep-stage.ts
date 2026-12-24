// How far a Keep has been built up: the plain hall, the hall with its corner tower, or the gothic keep.
import type { MapObject } from './map-object';

/** 0: as first built; 1: upgraded, with a corner tower; 2: rebuilt in the gothic style. */
export type KeepStage = 0 | 1 | 2;

/** The stage of `object`; 0 for anything but an upgraded Keep. */
export function keepStage(object: Pick<MapObject, 'upgraded' | 'gothic'>): KeepStage {
  if (object.gothic) return 2;
  return object.upgraded ? 1 : 0;
}
