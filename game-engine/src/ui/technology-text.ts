// Player-facing text for the technology tree: what a technology changes, in numbers, and where it stands. No DOM.
import type { Messages, TextPick } from '../i18n/messages';
import { moreStorage, type StorageForm } from '../sim/building-storage';
import { COMBAT_CONFIG } from '../sim/combat-config';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { areaReach, KEEP_CONFIG } from '../sim/keep-config';
import { strongAgainst, weakAgainst } from '../sim/matchups';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import { ARMY_SKILL_PERCENT } from '../sim/army-skills';
import { blowPercent, hitPointsAt } from '../sim/structure-levels';
import { productionAt } from '../sim/production-levels';
import type { ResearchView } from '../sim/research';
import { RESOURCE_KINDS } from '../sim/resource-kind';
import { TECHNOLOGIES, type Technology } from '../sim/technology';
import { isTower, towerRoom } from '../sim/tower-kind';
import { trainingPercent } from '../sim/training';
import { POPULATION_CONFIG } from '../sim/population-config';
import type { UnitKind, UnitKindInfo } from '../sim/unit-kind';
import { unitStats } from '../sim/unit-levels';

/** Where a technology stands: `available` means its needs are met, whether or not it can be paid now; `plannable` that they will be, once what is under way or queued is finished. */
export type TechnologyState = 'finished' | 'current' | 'queued' | 'available' | 'plannable' | 'locked';

/** Where `technology` stands in `research`. */
export function technologyState(research: ResearchView, technology: Technology): TechnologyState {
  if (research.finished.includes(technology)) return 'finished';
  if (research.current === technology) return 'current';
  if (research.queue.includes(technology)) return 'queued';
  if (awaitsKeep(research)) return 'locked';
  const { needs } = TECHNOLOGIES[technology];
  if (needs === null || research.finished.includes(needs)) return 'available';
  return needs === research.current || research.queue.includes(needs) ? 'plannable' : 'locked';
}

/** How far the current research is, 0 to 100; 0 without one. */
export function researchPercent(research: ResearchView): number {
  return research.current === null ? 0 : Math.floor((100 * research.progress) / TECHNOLOGIES[research.current].ticks);
}

/**
 * What `technology` does, a line each: an income or a strength before and after, or a new soldier's matchups and figures
 * (the technology's description names the soldier).
 */
export function effectLines(technology: Technology): TextPick[] {
  const { effect } = TECHNOLOGIES[technology];
  if (effect.type === 'building') return effect.kinds.flatMap((kind) => buildingChanges(kind, effect.level));
  if (effect.type === 'army') {
    const { skill, level } = effect;
    return [percentLine((m) => m.technology.everySoldier[skill], 100 + ARMY_SKILL_PERCENT * (level - 1), 100 + ARMY_SKILL_PERCENT * level)];
  }
  if (effect.type === 'construct') return buildingLines(effect.kind);
  if (effect.type === 'unit') {
    const [before, after] = [figures(effect.kind, effect.level - 1), figures(effect.kind, effect.level)];
    return after.flatMap((figure, i): TextPick[] => {
      const old = before[i];
      return figure.value === old.value ? [] : [(m) => m.technology.change(figure.name(m), old.text(m), figure.text(m))];
    });
  }
  if (effect.type === 'gothicKeep') return gothicLines();
  const { kind } = effect;
  const facts = figures(kind, 0).map((f): TextPick => (m) => m.technology.fact(f.name(m), f.text(m)));
  return [...matchupLines(kind), ...facts];
}

/** `Strong against: Archer, Knight` and `Weak against: Spearman`. */
function matchupLines(kind: UnitKind): TextPick[] {
  const list = (kinds: readonly UnitKind[]): TextPick => (m) => kinds.map((each) => m.names.units[each]).join(', ');
  const [strong, weak] = [list(strongAgainst(kind)), list(weakAgainst(kind))];
  return [(m) => m.technology.fact(m.panel.strongAgainst, strong(m)), (m) => m.technology.fact(m.panel.weakAgainst, weak(m))];
}

/** What a building of `kind` gains at `level`: its income, its training time, or its strength, and for a keep its storage. */
function buildingChanges(kind: ObjectKind, level: number): TextPick[] {
  if (productionAt(kind)) return [incomeLine(kind, level)];
  if (kind === ObjectKind.Barracks) return [percentLine((m) => m.technology.trainingTime, trainingPercent(level - 1), trainingPercent(level))];
  const [before, after] = [blowPercent(kind, level - 1), blowPercent(kind, level)];
  const strength = before === after ? strengthLine(kind, level) : percentLine((m) => m.technology.blow, before, after);
  return kind === ObjectKind.Keep ? [strength, storageLine({ kind, level: level - 1 }, { kind, level })] : [strength];
}

/** `More storage: +150 wood, +150 stone`: what a building gains from one form to the next. */
function storageLine(before: StorageForm, after: StorageForm): TextPick {
  const more = moreStorage(before, after);
  const gains = RESOURCE_KINDS.filter((kind) => more[kind] > 0);
  return (m) => m.technology.fact(m.technology.moreStorage, gains.map((kind) => `+${more[kind]} ${m.build.amounts[kind]}`).join(', '));
}

/** `Every soldier, health: 100% → 115%`. */
function percentLine(what: TextPick, before: number, after: number): TextPick {
  return (m) => m.technology.change(what(m), m.technology.percent(before), m.technology.percent(after));
}

/** True when `research` waits for the first upgrade of a keep: the tree can only be read. */
export function awaitsKeep(research: ResearchView): boolean {
  return !research.open && research.current === null && research.finished.length === 0 && research.queue.length === 0;
}

/** `Wall: 150 → 225`, a building's health up to `level`. */
function strengthLine(kind: ObjectKind, level: number): TextPick {
  return (m) => m.technology.change(m.technology.healthOf(m.names.objects[kind]), String(hitPointsAt(kind, level - 1)), String(hitPointsAt(kind, level)));
}

/** A new building: its name, size and health, and for a tower its room for soldiers. */
function buildingLines(kind: ObjectKind): TextPick[] {
  const { width, height } = OBJECT_KINDS[kind];
  return [
    (m) => m.technology.newBuilding(m.names.objects[kind]),
    (m) => m.technology.fact(m.technology.size, m.technology.tiles(width, height)),
    (m) => m.technology.fact(m.technology.stats.hitPoints, String(hitPointsAt(kind))),
    ...(isTower(kind) ? [(m: Messages): string => m.technology.soldiersOnTop(towerRoom(kind), m.names.objects[ObjectKind.Tower], towerRoom(ObjectKind.Tower))] : []),
  ];
}

/** What the gothic keep brings over an upgraded one: its health, its building area, its room for soldiers and its storage. */
function gothicLines(): TextPick[] {
  const { gothicHitPoints, upgraded, gothic } = KEEP_CONFIG;
  return [
    (m) => m.technology.newKeep,
    (m) => m.technology.fact(m.technology.healthOf(m.names.objects[ObjectKind.Keep]), `+${gothicHitPoints}`),
    (m) => m.technology.change(m.technology.buildingArea, String(areaReach(upgraded)), String(areaReach(gothic))),
    (m) => m.technology.change(m.technology.soldierLimit, String(upgraded.soldiers), String(gothic.soldiers)),
    storageLine({ kind: ObjectKind.Keep, upgraded: true }, { kind: ObjectKind.Keep, upgraded: true, gothic: true }),
  ];
}

/** `Wheat farm: 3 food every 40 s → 4 food every 40 s` for the step up to `level`. */
function incomeLine(kind: ObjectKind, level: number): TextPick {
  const income = (at: number): TextPick => {
    const production = productionAt(kind, at);
    if (!production) return () => '';
    const { resource, yield: amount, cycleTicks } = production;
    return (m) => m.technology.yields(`${amount} ${m.build.amounts[resource]}`, cycleTicks / TICKS_PER_SECOND);
  };
  const [before, after] = [income(level - 1), income(level)];
  return (m) => m.technology.change(m.names.objects[kind], before(m), after(m));
}

/** One of a soldier's figures. */
interface Figure {
  readonly name: TextPick;
  readonly value: number;
  readonly text: TextPick;
}

/** A soldier's or siege engine's figures at `level`, always in the same order. */
function figures(kind: UnitKind, level: number): Figure[] {
  const stats = unitStats(kind, level);
  const plain = (name: TextPick, value: number): Figure => ({ name, value, text: () => String(value) });
  const seconds = stats.strikeTicks / TICKS_PER_SECOND;
  return [
    plain((m) => m.technology.stats.hitPoints, stats.hitPoints),
    plain((m) => m.technology.stats.damage, stats.damage),
    plain((m) => m.technology.stats.reach, stats.reach),
    { name: (m) => m.technology.stats.strike, value: seconds, text: (m) => m.technology.seconds(seconds) },
    ...(stats.crew === undefined ? [] : engineFigures(stats, stats.crew)),
  ];
}

/** What only a siege engine has: its `crew`, the speed they push it at and, for a ram, the shots that destroy it. */
function engineFigures({ pace = POPULATION_CONFIG, hitPoints, shotsPerHitPoint }: UnitKindInfo, crew: number): Figure[] {
  const speed = Math.round((10 * TICKS_PER_SECOND) / pace.straightStepTicks) / 10;
  const figures: Figure[] = [
    { name: (m) => m.technology.stats.crew, value: crew, text: () => String(crew) },
    { name: (m) => m.technology.stats.pace, value: speed, text: (m) => m.technology.tilesPerSecond(speed) },
  ];
  if (shotsPerHitPoint === undefined) return figures;
  const shots = Math.ceil(hitPoints / COMBAT_CONFIG.arrowDamageToRam) * shotsPerHitPoint;
  return [...figures, { name: (m) => m.technology.stats.shots, value: shots, text: () => String(shots) }];
}
