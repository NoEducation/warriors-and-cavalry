// Every playing slot's realm, in slot order, and the per-realm steps the world runs over all of them.
import { Economy } from './economy';
import { IdCounter } from './id-counter';
import type { MapObject } from './map-object';
import type { PeasantView } from './peasant-view';
import type { PopulationSummary } from './population';
import type { PopulationHost } from './population-host';
import { Realm } from './realm';
import type { ResourceAmounts } from './resource-kind';
import { TreeClaims } from './tree-claims';

export class Realms {
  /** The realms in ascending slot order. */
  private readonly realms: readonly Realm[];
  private readonly ids: IdCounter;

  /**
   * One realm per slot of `players` in `world`: the home slot holds `homeEconomy`, every other slot a new
   * economy starting with `otherStart`. One peasant id counter and
   * one set of tree claims are shared by all realms. Create once per world.
   */
  public constructor(
    world: PopulationHost,
    players: readonly number[],
    homeSlot: number,
    homeEconomy: Economy,
    otherStart: ResourceAmounts,
  ) {
    this.ids = new IdCounter();
    const shared = { world, ids: this.ids, claims: new TreeClaims() };
    const slots = [...players].sort((a, b) => a - b);
    this.realms = slots.map((slot) => new Realm(slot, slot === homeSlot ? homeEconomy : new Economy(otherStart), shared));
  }

  /** The id the next peasant of any realm will get. */
  public get nextPeasantId(): number { return this.ids.peek; }

  /** The realm of `slot`; undefined for a slot that is not playing. */
  public of(slot: number): Realm | undefined {
    for (const realm of this.realms) if (realm.slot === slot) return realm;
    return undefined;
  }

  /** Every realm in ascending slot order. */
  public all(): readonly Realm[] {
    return this.realms;
  }

  /** The realm `object` belongs to; undefined for no object, one without an owner or one whose owner is not playing. */
  public ownerOf(object: MapObject | undefined): Realm | undefined {
    return object?.owner === undefined ? undefined : this.of(object.owner);
  }

  /** Slot `slot`'s workers and worker limit; null for a slot that is not playing. */
  public populationOf(slot: number): PopulationSummary | null {
    const population = this.of(slot)?.population;
    return population ? { count: population.count, housing: population.housing } : null;
  }

  /**
   * Call for every object added, after capacity and hit points: an owned building goes to its realm's production,
   * then population; an object without an owner (a tree) goes to every realm's production, for its tree checks. An
   * owned building whose owner has no realm gets no realm step (unreachable through `apply` and the match setup).
   */
  public added(object: MapObject): void {
    const owner = this.ownerOf(object);
    if (owner) {
      owner.counts.set(object.kind, (owner.counts.get(object.kind) ?? 0) + 1);
      owner.production.added(object);
      owner.population.buildingAdded(object);
    } else if (object.owner === undefined) {
      for (const realm of this.realms) realm.production.added(object);
    }
  }

  /**
   * Call for every object removed, after capacity and hit points; the counterpart of `added`. An owned building whose
   * owner has no realm gets no realm step (unreachable through `apply` and the match setup).
   */
  public removed(object: MapObject): void {
    const owner = this.ownerOf(object);
    if (owner) {
      if (object.upgraded) owner.upgradedKeeps.delete(object.id);
      if (object.gothic) owner.gothicKeeps.delete(object.id);
      owner.counts.set(object.kind, (owner.counts.get(object.kind) ?? 0) - 1);
      owner.production.removed(object);
      owner.population.buildingRemoved(object);
    } else if (object.owner === undefined) {
      for (const realm of this.realms) realm.production.removed(object);
    }
  }

  /**
   * One tick of every realm in slot order: its workers, then its production, whose batches the workers pick up;
   * `chop` gets the trees its woodcutters finished a round on. Call from `World.tick`.
   */
  public tick(chop: (felled: number[]) => void): void {
    for (const { population, production } of this.realms) {
      population.tick();
      chop(population.collect(production.tick((id) => population.isWorking(id))));
    }
  }

  /** All peasants of every realm in ascending id order: the realms' own ascending lists, merged. */
  public *peasants(): Iterable<PeasantView> {
    const lists = this.realms.map((realm) => realm.population.peasants()[Symbol.iterator]());
    const heads = lists.map((list) => list.next().value as PeasantView | undefined);
    for (;;) {
      let lowest = -1;
      for (let i = 0; i < heads.length; i++) {
        const head = heads[i];
        if (head && (lowest < 0 || head.id < heads[lowest]!.id)) lowest = i;
      }
      if (lowest < 0) return;
      yield heads[lowest]!;
      heads[lowest] = lists[lowest].next().value as PeasantView | undefined;
    }
  }

  /** The peasant `id` of any realm, or undefined. */
  public peasantById(id: number): PeasantView | undefined {
    for (const realm of this.realms) {
      const peasant = realm.population.peasantById(id);
      if (peasant) return peasant;
    }
    return undefined;
  }

  /** Takes `amount` hit points from peasant `id` of whichever realm it is in; unknown ids change nothing. */
  public damagePeasant(id: number, amount: number): void {
    for (const realm of this.realms) realm.population.damage(id, amount);
  }

  /** Removes the peasants killed this tick, realm by realm in slot order. */
  public removeDeadPeasants(): void {
    for (const realm of this.realms) realm.population.removeDead();
  }
}
