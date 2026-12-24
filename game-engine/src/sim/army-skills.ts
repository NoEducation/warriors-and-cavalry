// What a realm's whole army has learned: improvements every soldier shares, on top of its own kind's level.

/** How far each shared skill has been researched, 0 to `ARMY_SKILL_LEVELS`. */
export interface ArmySkills {
  /** Raises hit points. */
  readonly toughness: number;
  /** Raises damage. */
  readonly arms: number;
}

/** An army without shared skills. */
export const NO_SKILLS: ArmySkills = Object.freeze({ toughness: 0, arms: 0 });

/** The highest level of a skill. */
export const ARMY_SKILL_LEVELS = 2;

/** What each level of a skill adds, in percent of the soldier's own figure. */
export const ARMY_SKILL_PERCENT = 15;

/** `value` raised by `level` levels of a skill, rounded up so that a small figure grows too. */
export function skilled(value: number, level: number): number {
  return Math.floor((value * (100 + ARMY_SKILL_PERCENT * level) + 99) / 100);
}
