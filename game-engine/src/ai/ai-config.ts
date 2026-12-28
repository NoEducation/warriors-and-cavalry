// Every tunable of the computer player, per level and shared. Frozen; tune by editing the source.
import { ObjectKind } from '../sim/object-kind';
import type { Level } from '../sim/level';
import { Technology } from '../sim/technology';
import { UnitKind } from '../sim/unit-kind';

/** What one level of computer player builds, wants and dares. */
export interface LevelProfile {
  /** Ticks between two thinks. */
  readonly thinkTicks: number;
  /** Buildings it may place in one think. */
  readonly buildsPerThink: number;
  /** The buildings of its opening, in order. */
  readonly opening: readonly ObjectKind[];
  /** Fewest Woodcutter huts it keeps: below it, it asks for a hut and keeps a hut's wood from other spending. */
  readonly minHuts: number;
  /** Caps on gatherer buildings. */
  readonly gatherers: Readonly<Record<'woodcutters' | 'farms' | 'quarries' | 'ironMines', number>>;
  /** Add a stairway inside the wall ring. */
  readonly stairs: boolean;
  /** How many Barracks it builds. */
  readonly barracks: number;
  /** The army it trains toward. */
  readonly wantedArmy: number;
  /** Spearmen to archers in what it trains. */
  readonly mix: readonly [spearmen: number, archers: number];
  /** The soldiers it may raise to answer the enemy's army, those it would rather research first. */
  readonly raises: readonly UnitKind[];
  /** The tick of the earliest attack. */
  readonly firstAttackTick: number;
  /** Fewest soldiers sent to attack. */
  readonly attackMinSoldiers: number;
  /** Own strength must be at least enemy strength times this over 10. */
  readonly attackMarginTenths: number;
  /** Ticks since the last attack started after which it attacks anyway. */
  readonly attackDeadlineTicks: number;
  /** Soldiers kept back when attacking; they guard the quarries and iron mines outside the walls (`OutpostWatch`). */
  readonly homeGuard: number;
  /** An attack group retreats below this share (tenths) of its starting strength; 0 never. */
  readonly retreatBelowTenths: number;
  /** Whether it rebuilds a lost Barracks. */
  readonly rebuildsBarracks: boolean;
  /** Ticks after a kind's count fell below the most it ever had before it places that kind again; 0 at once. */
  readonly rebuildDelayTicks: number;
  /** Whether an attack of at least `attackMinSoldiers` splits, half striking from the side (`FlankPlan`). */
  readonly flanks: boolean;
  /** Whether it rings its Keep with walls, a Gate and two Towers (`CastleAdvisor`) and posts Archers on them. */
  readonly walls: boolean;
  /** Whether it builds an outer ward with sections, Gates and more Towers round that ring (`WardPlanner`). */
  readonly outerWard: boolean;
  /**
   * The buildings its castle keeps plots for, in the order the plots are found: the big ones first, so the small ones fill
   * the gaps (`TownPlanner`). What it may own more of stands outside the walls.
   */
  readonly town: readonly ObjectKind[];
  /** What it researches for a finished castle, in order, after upgrading its Keep (`wallUpgrade`); none leaves its walls low. */
  readonly castleStudies: readonly Technology[];
}

const K = ObjectKind;
const U = UnitKind;
const T = Technology;

/** A town with `count` buildings of each kind, in the order given. */
function town(...wanted: readonly (readonly [kind: ObjectKind, count: number])[]): readonly ObjectKind[] {
  return Object.freeze(wanted.flatMap(([kind, count]) => Array.from({ length: count }, () => kind)));
}

/** The computer player's settings. */
export const AI_CONFIG: Readonly<{
  levels: Readonly<Record<Level, LevelProfile>>;
  /** Candidate sites tried in one think. */
  siteTriesPerThink: number;
  /** Candidate tiles examined (placeable or not) in one think. */
  siteScansPerThink: number;
  /** Thinks without a site after which the step is dropped. */
  giveUpTries: number;
  /** Ticks after a step or kind was dropped when it is tried again from scratch (its sites may have come back). */
  dropRetryTicks: number;
  /** Tiles from the own Keep toward the enemy Keep where an attack group gathers. */
  rallyDistance: number;
  /** A soldier within this many tiles (max of |dx|, |dy|) of the rally point has gathered. */
  rallyRadius: number;
  /** Additional soldiers sought after each launch. */
  waveGrowth: number;
  /** Enemy soldiers from which on an army is answered in full; fewer count in proportion. */
  answerFullAt: number;
  /** Places kept free in the wanted army for a soldier that answers the enemy but cannot be raised yet. */
  answerRoom: number;
  /** How much better Knights must fare than Spearmen and Archers before smiths are built for them, in percent. */
  knightLead: number;
  /** How much of the level's own mix stays in an army that answers the enemy, against percents of `answerScore`. */
  answerMixWeight: number;
  /** Target army size per parallel training queue for planning construction. */
  troopsPerQueue: number;
  /** A gathering building with an enemy Wall, Gate or Tower this near (max of |dx|, |dy|) is not exposed. */
  exposedRadius: number;
  /** Enemy soldiers this close (tiles) to the attack group count against it. */
  scoutRadius: number;
  /** Most soldiers of an attack group sent at one enemy who attacks the group; the others go on with the attack. */
  fightersPerFoe: number;
  /** Ticks an attack group leaves alone an enemy it found no way to. */
  foeSkipTicks: number;
  /** An intruder within this many tiles (max of |dx|, |dy|) of the own Keep's centre calls an attack home. */
  keepAlarmRadius: number;
  /** Thinks in a row that gathering holds still for an intruder that neither hurts nor nears the Keep. */
  gatherPauseThinks: number;
  /** Tiles from the enemy Keep's centre, to the left of the line between the Keeps, where a flank gathers. */
  flankDistance: number;
  /** Ticks after an attack started when both halves strike even if not every member reached its point. */
  flankWaitTicks: number;
  /** Prefer hut sites with a grove this close to shorten trips. */
  hutGroveRadius: number;
  /** Fewest nearby trees for a preferred hut site. */
  hutMinTrees: number;
  /** Tiles the wall ring may lie out from the Keep, tried in this order. */
  wallMargins: readonly number[];
  /** The same for a ring without an outer ward, which has the whole town inside: those with room for it first. */
  townMargins: readonly number[];
  /** Share of the wood stores (tenths) from which on the computer builds on the farm and home plots still free. */
  townFillTenths: number;
  /**
   * Ticks a building waits for a plot turned down because of people on it before it goes elsewhere; longer than a smith
   * stands at the forge.
   */
  plotWaitTicks: number;
  /** Times a wall ring is planned in all; after that many drops it never builds walls again. */
  wallAttempts: number;
  /** Most perimeter tiles of one ring that may hold a tree or stump (each walled once a woodcutter clears it). */
  wallTreeTiles: number;
  /** Tiles (max of |dx|, |dy|) from a tree on the wall ring within which a hut to fell it is placed. */
  clearingHutReach: number;
  /** Sites by a ring tree a clearing Woodcutter hut checks with the home-access fill in one think. */
  clearingSiteTries: number;
  /** Tiles outward from the Gate (3 wide) kept free of buildings, so the way out cannot be boxed in. */
  gateCorridorDepth: number;
  /** Tiles from the inner ring to the outer ward's wall on each side, the preferred first; at least 4 for the cross walls. */
  wardGaps: readonly number[];
  /** Outer wards that fit the ground but shut in the home before the plan is given up. */
  wardTries: number;
  /** Stone the outer ward leaves for other buildings. */
  wardStoneReserve: number;
  /** Most tiles of the outer ward walled at once. */
  wardLineTiles: number;
  /** Archers kept on each manned Tower by a profile with `walls` (`TowerWatch`). */
  towerArchers: number;
  /** Towers manned however small the army is. */
  towersManned: number;
  /** One more Tower is manned for every so many soldiers. */
  soldiersPerTower: number;
  /** Mines this near each other (tiles, max of |dx|, |dy|) share their guards. */
  outpostSpread: number;
  /** An enemy soldier this near a mine outside the walls (tiles, max of |dx|, |dy|) calls for help; far enough out for help from home to arrive. */
  outpostAlarmRadius: number;
}> = Object.freeze({
  levels: Object.freeze({
    easy: Object.freeze({
      thinkTicks: 30,
      buildsPerThink: 1,
      opening: Object.freeze([K.Keep, K.WoodcutterHut, K.WheatFarm, K.Hovel]),
      minHuts: 1,
      gatherers: Object.freeze({ woodcutters: 2, farms: 2, quarries: 1, ironMines: 0 }),
      stairs: false,
      barracks: 1,
      wantedArmy: 8,
      mix: Object.freeze([3, 1] as const),
      raises: Object.freeze([U.Spearman, U.Archer]),
      firstAttackTick: 6000,
      attackMinSoldiers: 6,
      attackMarginTenths: 15,
      attackDeadlineTicks: 3600,
      homeGuard: 2,
      retreatBelowTenths: 0,
      rebuildsBarracks: false,
      rebuildDelayTicks: 1200,
      flanks: false,
      walls: true,
      outerWard: false,
      town: town([K.WheatFarm, 3], [K.Barracks, 1], [K.Hovel, 4]),
      castleStudies: Object.freeze([]),
    }),
    medium: Object.freeze({
      thinkTicks: 20,
      buildsPerThink: 1,
      opening: Object.freeze([
        K.Keep, K.WoodcutterHut, K.WoodcutterHut, K.WheatFarm, K.Quarry, K.Hovel,
      ]),
      minHuts: 2,
      gatherers: Object.freeze({ woodcutters: 4, farms: 4, quarries: 2, ironMines: 0 }),
      stairs: false,
      barracks: 2,
      wantedArmy: 14,
      mix: Object.freeze([2, 1] as const),
      raises: Object.freeze([U.Spearman, U.Archer, U.Knight, U.LightCavalry]),
      firstAttackTick: 4200,
      attackMinSoldiers: 8,
      attackMarginTenths: 12,
      attackDeadlineTicks: 2400,
      homeGuard: 3,
      retreatBelowTenths: 6,
      rebuildsBarracks: true,
      rebuildDelayTicks: 0,
      flanks: false,
      walls: true,
      outerWard: false,
      town: town([K.WheatFarm, 4], [K.Barracks, 2], [K.Blacksmith, 1], [K.Armourer, 1], [K.Hovel, 3]),
      castleStudies: Object.freeze([T.HighWalls]),
    }),
    hard: Object.freeze({
      thinkTicks: 10,
      buildsPerThink: 2,
      opening: Object.freeze([
        K.Keep, K.WoodcutterHut, K.WoodcutterHut, K.WoodcutterHut, K.WheatFarm, K.Hovel,
        K.WheatFarm, K.Quarry, K.Quarry,
      ]),
      minHuts: 3,
      gatherers: Object.freeze({ woodcutters: 5, farms: 5, quarries: 3, ironMines: 2 }),
      stairs: true,
      barracks: 3,
      wantedArmy: 24,
      mix: Object.freeze([1, 1] as const),
      raises: Object.freeze([U.Spearman, U.Archer, U.Knight, U.Crossbowman, U.LightCavalry]),
      firstAttackTick: 3000,
      attackMinSoldiers: 8,
      attackMarginTenths: 10,
      attackDeadlineTicks: 1800,
      homeGuard: 4,
      retreatBelowTenths: 8,
      rebuildsBarracks: true,
      rebuildDelayTicks: 0,
      flanks: true,
      walls: true,
      outerWard: true,
      town: town([K.WheatFarm, 5], [K.Barracks, 3], [K.SiegeWorkshop, 1], [K.Blacksmith, 1], [K.Armourer, 1], [K.Hovel, 6]),
      castleStudies: Object.freeze([T.HighWalls, T.SplayedTowers, T.ButtressedWalls]),
    }),
  }),
  siteTriesPerThink: 400,
  siteScansPerThink: 1500,
  giveUpTries: 8,
  dropRetryTicks: 1800,
  rallyDistance: 10,
  rallyRadius: 5,
  waveGrowth: 2,
  answerFullAt: 6,
  answerRoom: 4,
  knightLead: 25,
  answerMixWeight: 60,
  troopsPerQueue: 8,
  exposedRadius: 6,
  scoutRadius: 14,
  fightersPerFoe: 3,
  foeSkipTicks: 300,
  keepAlarmRadius: 8,
  gatherPauseThinks: 15,
  flankDistance: 12,
  flankWaitTicks: 1200,
  hutGroveRadius: 8,
  hutMinTrees: 10,
  wallMargins: Object.freeze([2, 3, 4, 5, 6]),
  townMargins: Object.freeze([6, 7, 5, 4, 3, 2]),
  townFillTenths: 3,
  plotWaitTicks: 900,
  wallAttempts: 2,
  wallTreeTiles: 12,
  clearingHutReach: 4,
  clearingSiteTries: 8,
  gateCorridorDepth: 3,
  wardGaps: Object.freeze([7, 6, 8, 5, 9, 4]),
  wardTries: 4,
  wardStoneReserve: 30,
  wardLineTiles: 10,
  towerArchers: 2,
  towersManned: 2,
  soldiersPerTower: 8,
  outpostSpread: 14,
  outpostAlarmRadius: 30,
});
