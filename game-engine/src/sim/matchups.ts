// Which soldier beats which: the kinds each one strikes harder, and the kinds its weapon does little to.
import { isSiege, UNIT_KIND_LIST, UnitKind } from './unit-kind';

/** What a strike does to a kind it is deadly to, strong against or weak against, in percent of its own damage. */
export const MATCHUP_PERCENT = Object.freeze({ deadly: 300, strong: 200, weak: 50 });

/** The kinds a soldier strikes for more and for less than its own damage; against any other kind it does just that. */
export interface Matchup {
  /** Struck hardest of all; only a knight on foot has such kinds. */
  readonly deadly: readonly UnitKind[];
  readonly strong: readonly UnitKind[];
  readonly weak: readonly UnitKind[];
}

const { Spearman, Archer, Crossbowman, Knight, LightCavalry, MountedKnight, Berserker } = UnitKind;

const matchup = (strong: readonly UnitKind[], weak: readonly UnitKind[], deadly: readonly UnitKind[] = []): Matchup =>
  Object.freeze({ deadly: Object.freeze(deadly), strong: Object.freeze(strong), weak: Object.freeze(weak) });

const EVEN = matchup([], []);

/**
 * Frozen; tune by editing the source. Every soldier a player trains beats at least one kind and is beaten by at least
 * one (see `beats`). Siege engines fight only buildings, so they are left out.
 */
const MATCHUPS: Readonly<Partial<Record<UnitKind, Matchup>>> = Object.freeze({
  // A long spear stops a horse, but slides off plate.
  [Spearman]: matchup([LightCavalry, MountedKnight], [Knight]),
  // Many light arrows: deadly to men in light armour, stopped by plate.
  [Archer]: matchup([Spearman, Crossbowman, Berserker], [Knight, MountedKnight]),
  // One heavy bolt goes through plate; it is wasted on quick men in light armour.
  [Crossbowman]: matchup([Knight, MountedKnight], [Spearman, Archer, LightCavalry, Berserker]),
  // Plate shrugs off spears and arrows, and one blow fells a fresh spearman or archer; but a sword hardly reaches a rider.
  [Knight]: matchup([Archer], [LightCavalry, MountedKnight], [Spearman, Berserker]),
  // Riders run down everyone on foot who has no spear.
  [LightCavalry]: matchup([Archer, Crossbowman, Knight, Berserker], [Spearman]),
  [MountedKnight]: matchup([Archer, Crossbowman, Knight, Berserker], [Spearman]),
  // Raiders only: they are on the shooters before a second volley.
  [Berserker]: matchup([Archer, Crossbowman], []),
});

/** The kinds a soldier of `kind` strikes harder or softer than usual. */
export function matchupOf(kind: UnitKind): Matchup {
  return MATCHUPS[kind] ?? EVEN;
}

/** What a strike of `attacker` does to a `defender`, in percent of its own damage. Call for unit against unit only. */
export function matchupPercent(attacker: UnitKind, defender: UnitKind): number {
  const { deadly, strong, weak } = matchupOf(attacker);
  if (deadly.includes(defender)) return MATCHUP_PERCENT.deadly;
  if (strong.includes(defender)) return MATCHUP_PERCENT.strong;
  return weak.includes(defender) ? MATCHUP_PERCENT.weak : 100;
}

/** The hit points a strike of `damage` by `attacker` takes from a `defender`: whole, and at least 1. */
export function matchupDamage(attacker: UnitKind, defender: UnitKind, damage: number): number {
  return Math.max(1, Math.floor((damage * matchupPercent(attacker, defender)) / 100));
}

/** The soldiers a player trains, in display order. */
const FIGHTERS: readonly UnitKind[] = Object.freeze(UNIT_KIND_LIST.filter((kind) => !isSiege(kind)));

/** True when `kind` has the upper hand over `other`: its strikes gain more from the matchup than the other's. */
export function beats(kind: UnitKind, other: UnitKind): boolean {
  return matchupPercent(kind, other) > matchupPercent(other, kind);
}

/** The kinds a player trains that `kind` beats, in display order; none for a siege engine. */
export function strongAgainst(kind: UnitKind): UnitKind[] {
  return FIGHTERS.filter((other) => !isSiege(kind) && beats(kind, other));
}

/** The kinds a player trains that beat `kind`, in display order; none for a siege engine. */
export function weakAgainst(kind: UnitKind): UnitKind[] {
  return FIGHTERS.filter((other) => !isSiege(kind) && beats(other, kind));
}
