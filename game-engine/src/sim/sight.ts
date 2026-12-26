// What one player can see: the questions drawing, sound, the minimap and clicks ask before they show anything.
import type { MapObject } from './map-object';
import type { Owner } from './owner';

/** A player's view of a world, in tiles. Positions may be fractional; anywhere off the map is out of sight. */
export interface Sight {
  /** Goes up whenever a tile comes into or goes out of sight, so users can skip work while nothing changed. */
  readonly version: number;
  /** True when the player sees what is at (x, y) now. */
  sees(x: number, y: number): boolean;
  /** True when the player has seen the ground at (x, y) at least once. */
  explored(x: number, y: number): boolean;
  /** True when a figure of `owner` standing at (x, y) is shown: the player's own always, others only in sight. */
  seesFigure(owner: Owner | undefined, x: number, y: number): boolean;
  /** True when `object` is the player's own or any of its tiles is in sight. */
  seesObject(object: MapObject): boolean;
  /** True when the player knows of the building `object`: it is their own, or they have seen it stand there. */
  knows(object: MapObject): boolean;
}

/** Sees everything: for the start screen's showcase and for tests of single layers. */
export const ALL_SEEN: Sight = Object.freeze({
  version: 0,
  sees: (): boolean => true,
  explored: (): boolean => true,
  seesFigure: (): boolean => true,
  seesObject: (): boolean => true,
  knows: (): boolean => true,
});
