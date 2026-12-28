// The technology tree: what a realm can research, in which order, for how much, and what each technology improves.
import type { ArmySkills } from './army-skills';
import { ObjectKind } from './object-kind';
import { type ResourceAmounts, resources } from './resource-kind';
import { UnitKind } from './unit-kind';

export const Technology = {
  SharpAxes: 1, Sawpit: 2, CropRotation: 3, HeavyPlough: 4, StoneHoist: 5, StoneSaws: 6, DeepShafts: 7, GreatBellows: 8,
  TemperedSpears: 9, MailHauberks: 10, BodkinArrows: 11, Longbows: 12, MasterArchers: 13, Crossbows: 14,
  TemperedPlate: 15, Destriers: 16,
  ButtressedWalls: 17, DressedWalls: 18, SplayedTowers: 19, IronboundTowers: 20, IronGates: 21, GreatGatehouse: 22,
  LightHorse: 23, VeteranRiders: 24, PaddedCollars: 25, SteelShoulders: 26, Whetstones: 27, WeaponMasters: 28, DrillYard: 29,
  KeepWalls: 30, KeepCladding: 31, IronboundKeep: 32, GothicKeep: 33,
  HighWalls: 34, GreatWalls: 35,
  CatapultCrew: 36, RamCrew: 37, WetHides: 38,
  RoundTowers: 39,
} as const;
export type Technology = (typeof Technology)[keyof typeof Technology];

/** The paths of the tree, in display order. */
export const TECHNOLOGY_PATHS = ['economy', 'war', 'army', 'defence'] as const;
export type TechnologyPath = (typeof TECHNOLOGY_PATHS)[number];

/**
 * What a finished technology does: raises every building of `kinds`, every soldier of `kind` or the whole army's
 * `skill` to `level`, lets the realm train soldiers of `kind`, build buildings of `kind`, or raise its keep to the gothic stage.
 */
export type TechnologyEffect =
  | { readonly type: 'building'; readonly kinds: readonly ObjectKind[]; readonly level: number }
  | { readonly type: 'unit'; readonly kind: UnitKind; readonly level: number }
  | { readonly type: 'army'; readonly skill: keyof ArmySkills; readonly level: number }
  | { readonly type: 'unlock'; readonly kind: UnitKind }
  | { readonly type: 'construct'; readonly kind: ObjectKind }
  | { readonly type: 'gothicKeep' };

/** Static description of a technology. */
export interface TechnologyInfo {
  readonly path: TechnologyPath;
  /** Its row in the path and its place along the row, for drawing the tree. */
  readonly row: number;
  readonly column: number;
  /** The technology that must be finished first; null for the first of a branch. */
  readonly needs: Technology | null;
  /** Paid when the research starts. */
  readonly cost: ResourceAmounts;
  /** Ticks of research. */
  readonly ticks: number;
  readonly effect: TechnologyEffect;
}

const building = (level: number, ...kinds: ObjectKind[]): TechnologyEffect =>
  Object.freeze({ type: 'building', kinds: Object.freeze(kinds), level });
const unit = (kind: UnitKind, level: number): TechnologyEffect => Object.freeze({ type: 'unit', kind, level });
const army = (skill: keyof ArmySkills, level: number): TechnologyEffect => Object.freeze({ type: 'army', skill, level });
const unlock = (kind: UnitKind): TechnologyEffect => Object.freeze({ type: 'unlock', kind });

const construct = (kind: ObjectKind): TechnologyEffect => Object.freeze({ type: 'construct', kind });

const T = Technology;
/** Frozen; tune by editing the source. A cost must fit the stores of an upgraded keep. */
export const TECHNOLOGIES: Readonly<Record<Technology, TechnologyInfo>> = Object.freeze({
  [T.SharpAxes]: { path: 'economy', row: 0, column: 0, needs: null, cost: resources(60, 30, 0), ticks: 300, effect: building(1, ObjectKind.WoodcutterHut) },
  [T.Sawpit]: { path: 'economy', row: 0, column: 1, needs: T.SharpAxes, cost: resources(90, 50, 0, 20), ticks: 600, effect: building(2, ObjectKind.WoodcutterHut) },
  [T.CropRotation]: { path: 'economy', row: 1, column: 0, needs: null, cost: resources(60, 30, 0), ticks: 300, effect: building(1, ObjectKind.WheatFarm) },
  [T.HeavyPlough]: { path: 'economy', row: 1, column: 1, needs: T.CropRotation, cost: resources(90, 40, 0, 30), ticks: 600, effect: building(2, ObjectKind.WheatFarm) },
  [T.StoneHoist]: { path: 'economy', row: 2, column: 0, needs: null, cost: resources(70, 40, 0), ticks: 300, effect: building(1, ObjectKind.Quarry) },
  [T.StoneSaws]: { path: 'economy', row: 2, column: 1, needs: T.StoneHoist, cost: resources(80, 60, 0, 30), ticks: 600, effect: building(2, ObjectKind.Quarry) },
  [T.DeepShafts]: { path: 'economy', row: 3, column: 0, needs: null, cost: resources(80, 50, 0), ticks: 400, effect: building(1, ObjectKind.IronMine) },
  [T.GreatBellows]: { path: 'economy', row: 3, column: 1, needs: T.DeepShafts, cost: resources(90, 60, 0, 40), ticks: 600, effect: building(1, ObjectKind.Blacksmith, ObjectKind.Armourer) },
  [T.TemperedSpears]: { path: 'war', row: 0, column: 0, needs: null, cost: resources(50, 0, 0, 20), ticks: 300, effect: unit(UnitKind.Spearman, 1) },
  [T.MailHauberks]: { path: 'war', row: 0, column: 1, needs: T.TemperedSpears, cost: resources(30, 0, 0, 40), ticks: 600, effect: unit(UnitKind.Spearman, 2) },
  [T.LightHorse]: { path: 'war', row: 1, column: 1, needs: T.TemperedSpears, cost: resources(60, 0, 100, 20), ticks: 600, effect: unlock(UnitKind.LightCavalry) },
  [T.VeteranRiders]: { path: 'war', row: 1, column: 2, needs: T.LightHorse, cost: resources(40, 0, 120, 40), ticks: 600, effect: unit(UnitKind.LightCavalry, 1) },
  [T.BodkinArrows]: { path: 'war', row: 2, column: 0, needs: null, cost: resources(60, 0, 0, 20), ticks: 300, effect: unit(UnitKind.Archer, 1) },
  [T.Longbows]: { path: 'war', row: 2, column: 1, needs: T.BodkinArrows, cost: resources(90, 0, 0, 20), ticks: 600, effect: unit(UnitKind.Archer, 2) },
  [T.MasterArchers]: { path: 'war', row: 2, column: 2, needs: T.Longbows, cost: resources(100, 0, 60, 40), ticks: 900, effect: unit(UnitKind.Archer, 3) },
  [T.Crossbows]: { path: 'war', row: 3, column: 1, needs: T.BodkinArrows, cost: resources(100, 0, 0, 40), ticks: 900, effect: unlock(UnitKind.Crossbowman) },
  [T.TemperedPlate]: { path: 'war', row: 4, column: 0, needs: null, cost: resources(40, 0, 0, 40), ticks: 400, effect: unit(UnitKind.Knight, 1) },
  [T.Destriers]: { path: 'war', row: 4, column: 1, needs: T.TemperedPlate, cost: resources(80, 0, 150, 40), ticks: 900, effect: unlock(UnitKind.MountedKnight) },
  [T.CatapultCrew]: { path: 'war', row: 5, column: 0, needs: null, cost: resources(60, 0, 80), ticks: 500, effect: unit(UnitKind.Catapult, 1) },
  [T.RamCrew]: { path: 'war', row: 5, column: 1, needs: null, cost: resources(40, 0, 80), ticks: 400, effect: unit(UnitKind.BatteringRam, 1) },
  [T.WetHides]: { path: 'war', row: 5, column: 2, needs: T.RamCrew, cost: resources(40, 0, 60, 20), ticks: 600, effect: unit(UnitKind.BatteringRam, 2) },
  [T.PaddedCollars]: { path: 'army', row: 0, column: 0, needs: null, cost: resources(40, 0, 80), ticks: 400, effect: army('toughness', 1) },
  [T.SteelShoulders]: { path: 'army', row: 0, column: 1, needs: T.PaddedCollars, cost: resources(0, 0, 60, 60), ticks: 800, effect: army('toughness', 2) },
  [T.Whetstones]: { path: 'army', row: 1, column: 0, needs: null, cost: resources(30, 40, 0, 10), ticks: 400, effect: army('arms', 1) },
  [T.WeaponMasters]: { path: 'army', row: 1, column: 1, needs: T.Whetstones, cost: resources(0, 0, 100, 50), ticks: 800, effect: army('arms', 2) },
  [T.DrillYard]: { path: 'army', row: 2, column: 0, needs: null, cost: resources(100, 60, 60), ticks: 600, effect: building(1, ObjectKind.Barracks) },
  [T.HighWalls]: { path: 'defence', row: 0, column: 0, needs: null, cost: resources(20, 60, 0), ticks: 300, effect: construct(ObjectKind.Wall) },
  [T.GreatWalls]: { path: 'defence', row: 0, column: 1, needs: T.HighWalls, cost: resources(60, 140, 0, 40), ticks: 900, effect: construct(ObjectKind.GreatWall) },
  [T.ButtressedWalls]: { path: 'defence', row: 1, column: 0, needs: null, cost: resources(20, 80, 0), ticks: 300, effect: building(1, ObjectKind.Wall, ObjectKind.LowWall, ObjectKind.GreatWall) },
  [T.DressedWalls]: { path: 'defence', row: 1, column: 1, needs: T.ButtressedWalls, cost: resources(30, 140, 0, 20), ticks: 600, effect: building(2, ObjectKind.Wall, ObjectKind.LowWall, ObjectKind.GreatWall) },
  [T.SplayedTowers]: { path: 'defence', row: 2, column: 0, needs: null, cost: resources(30, 90, 0), ticks: 300, effect: building(1, ObjectKind.Tower, ObjectKind.RoundTower) },
  [T.IronboundTowers]: { path: 'defence', row: 2, column: 1, needs: T.SplayedTowers, cost: resources(40, 120, 0, 40), ticks: 600, effect: building(2, ObjectKind.Tower, ObjectKind.RoundTower) },
  [T.RoundTowers]: { path: 'defence', row: 2, column: 2, needs: T.IronboundTowers, cost: resources(60, 130, 0, 40), ticks: 900, effect: construct(ObjectKind.RoundTower) },
  [T.IronGates]: { path: 'defence', row: 3, column: 0, needs: null, cost: resources(50, 30, 0, 20), ticks: 300, effect: building(1, ObjectKind.Gate) },
  [T.GreatGatehouse]: { path: 'defence', row: 3, column: 1, needs: T.IronGates, cost: resources(90, 130, 0, 40), ticks: 900, effect: construct(ObjectKind.GreatGate) },
  [T.KeepWalls]: { path: 'defence', row: 4, column: 0, needs: null, cost: resources(40, 100, 0), ticks: 400, effect: building(1, ObjectKind.Keep) },
  [T.KeepCladding]: { path: 'defence', row: 4, column: 1, needs: T.KeepWalls, cost: resources(60, 150, 0, 20), ticks: 800, effect: building(2, ObjectKind.Keep) },
  [T.IronboundKeep]: { path: 'defence', row: 4, column: 2, needs: T.KeepCladding, cost: resources(60, 120, 0, 60), ticks: 900, effect: building(3, ObjectKind.Keep) },
  [T.GothicKeep]: { path: 'defence', row: 5, column: 1, needs: T.KeepWalls, cost: resources(120, 160, 0, 40), ticks: 900, effect: Object.freeze({ type: 'gothicKeep' }) },
});

/** Every technology, in display and checksum order. */
export const TECHNOLOGY_LIST: readonly Technology[] = Object.freeze(Object.values(Technology));

/** The technology that lets a realm train `kind`; null for a kind every realm can train. */
export function technologyUnlocking(kind: UnitKind): Technology | null {
  return TECHNOLOGY_LIST.find((id) => {
    const { effect } = TECHNOLOGIES[id];
    return effect.type === 'unlock' && effect.kind === kind;
  }) ?? null;
}

/** The technology that lets a realm build `kind`; null for a kind every realm can build. */
export function technologyForBuilding(kind: ObjectKind): Technology | null {
  return CONSTRUCTS.get(kind) ?? null;
}

/** The technology of each kind that needs one, looked up on every placement check. */
const CONSTRUCTS = new Map<ObjectKind, Technology>(TECHNOLOGY_LIST.flatMap((id) => {
  const { effect } = TECHNOLOGIES[id];
  return effect.type === 'construct' ? [[effect.kind, id] as const] : [];
}));
