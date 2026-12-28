// The flames, sparks, smoke and dust of one burning building, as the puffs the castle fire's shader moves.
import { OBJECT_KINDS, ObjectKind } from '../../sim/object-kind';
import { hash2 } from '../../sim/rng';
import { isWall } from '../../sim/wall-kind';
import type { BurningBuilding } from './castle-falls';
import { FALL_CONFIG } from './fall-timeline';

/** What a puff is; the shader knows them by these numbers. */
export const PuffKind = { Flame: 0, Spark: 1, Smoke: 2, Dust: 3 } as const;
export type PuffKind = (typeof PuffKind)[keyof typeof PuffKind];

/** Frozen; tune by editing the source. Puffs per building: `base`, and so many more for each tile it covers. */
export const PUFF_CONFIG = Object.freeze({
  flames: Object.freeze({ base: 5, perTile: 3.5 }),
  sparks: Object.freeze({ base: 2, perTile: 0.7 }),
  smoke: Object.freeze({ base: 2, perTile: 0.9 }),
  dust: Object.freeze({ base: 3, perTile: 1 }),
  /** The share of puffs a piece of wall gets: a castle has them by the hundred. */
  wallShare: 0.45,
  /** How high up a building burns before it comes down, in world units; a wall and the Keep differ. */
  height: 0.9,
  wallHeight: 0.7,
  keepHeight: 2.1,
});

export interface Puff {
  readonly kind: PuffKind;
  readonly x: number;
  readonly z: number;
  /** How far above the floor it starts while the building stands. */
  readonly lift: number;
  readonly size: number;
  /** Its own rhythm, in [0, 1). */
  readonly chance: number;
  /** It is there from `from` until `until`; the building comes down at `falls`. Seconds. */
  readonly from: number;
  readonly until: number;
  readonly falls: number;
}

/** The puffs of `fire`. Pure: the same building always burns the same way. */
export function firePuffs(fire: BurningBuilding): Puff[] {
  const c = PUFF_CONFIG;
  const { object, from, falls } = fire;
  const { width, height } = OBJECT_KINDS[object.kind];
  const wall = isWall(object.kind);
  const top = wall ? c.wallHeight : object.kind === ObjectKind.Keep ? c.keepHeight : c.height;
  const bulk = wall ? 0.8 : Math.min(1.5, 0.8 + 0.12 * Math.max(width, height));
  const puffs: Puff[] = [];
  const add = (kind: PuffKind, many: { readonly base: number; readonly perTile: number }, size: number, start: number, until: number): void => {
    const count = Math.max(1, Math.round((many.base + many.perTile * width * height) * (wall ? c.wallShare : 1)));
    for (let i = 0; i < count; i++) {
      const luck = (salt: number): number => hash2(0x2f1d + kind * 97 + salt, object.id, i);
      puffs.push({
        kind, falls, from: start, until,
        x: object.tx + width * (0.08 + 0.84 * luck(1)),
        z: object.ty + height * (0.08 + 0.84 * luck(2)),
        lift: top * luck(3),
        size: size * bulk * (0.7 + 0.6 * luck(4)),
        chance: luck(5),
      });
    }
  };
  add(PuffKind.Flame, c.flames, 0.34, from, from + FALL_CONFIG.flamesOut);
  add(PuffKind.Spark, c.sparks, 0.05, from, from + FALL_CONFIG.flamesFade);
  add(PuffKind.Smoke, c.smoke, 0.75, from, from + FALL_CONFIG.smokeOut);
  add(PuffKind.Dust, c.dust, 0.8, falls + FALL_CONFIG.collapse * 0.45, falls + FALL_CONFIG.collapse + 2.2);
  return puffs;
}
