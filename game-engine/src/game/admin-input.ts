// Admin mode's wiring (dev builds, local games): the menu's buttons and the clicks that place soldiers on the map.
import type { TextPick } from '../i18n/messages';
import type { TextScope } from '../i18n/text-scope';
import type { Pointer } from '../input/pointer';
import type { AdminCommand, AdminResult } from '../sim/admin-command';
import { type Owner, RAIDERS } from '../sim/owner';
import type { ResourceKind } from '../sim/resource-kind';
import { TECHNOLOGY_LIST } from '../sim/technology';
import type { TileCoord } from '../sim/tile-coord';
import type { UnitKind } from '../sim/unit-kind';
import type { World } from '../sim/world';
import { AdminPanel, type AdminSide, type PlaceCount } from '../ui/admin-panel';
import type { BuildController } from './build-controller';

const LEFT_BUTTON = 0;
const RIGHT_BUTTON = 2;
/** What one press of a "+100" button adds. */
const GRANT_AMOUNT = 100;

/** Why a button did nothing; developer text, so English only. */
const FAILURES: Readonly<Record<Extract<AdminResult, { ok: false }>['reason'], string>> = {
  GameOver: 'Admin: the game is over', NoRoom: 'Admin: nobody can stand there', UnknownOwner: 'Admin: that side is not playing',
};

/** What admin mode acts on; Game and GameInput own all of it. */
export interface AdminTargets {
  readonly currentWorld: () => World;
  readonly builder: BuildController;
  /** Drops the chosen build tool. */
  readonly dropTool: () => void;
  /** The tile a click places soldiers on: the wall walk or roof under the cursor, else the ground there. */
  readonly placeTile: () => TileCoord | null;
  readonly mapShown: () => boolean;
  readonly showMap: () => void;
  readonly onMessage: (text: TextPick) => void;
}

export class AdminInput {
  private readonly panel: AdminPanel;
  private owner: Owner = 0;
  private count: PlaceCount = 1;
  private unitKind: UnitKind | null = null;
  /** The wish for unlimited resources, carried over to the next map; null until the menu first opens. */
  private unlimited: boolean | null = null;
  /** The world last seen and the sides offered for it, to notice a new map or a player going out. */
  private world: World | null = null;
  private sideKey = '';

  /** Builds the closed menu in `parent` and listens on `pointer` and `keys` (usually `window`). Create once at setup. */
  public constructor(parent: HTMLElement, pointer: Pointer, keys: EventTarget, texts: TextScope, private readonly targets: AdminTargets) {
    this.panel = new AdminPanel(parent, texts, {
      onUnlimited: () => this.setUnlimited(!this.targets.currentWorld().economy.unlimited),
      onGrant: (kinds) => this.grant(kinds),
      onSide: (owner) => (this.owner = owner),
      onCount: (count) => (this.count = count),
      onUnit: (kind) => this.choose(kind),
      onFinishResearch: () => this.apply({ type: 'finishResearch' }),
      onShowMap: targets.showMap,
      onClose: () => this.close(),
    });
    pointer.onPress((button) => {
      if (button === RIGHT_BUTTON) this.unitKind = null;
    });
    pointer.onClick((button) => {
      if (button === LEFT_BUTTON) this.placeAt(targets.placeTile());
    });
    keys.addEventListener('keydown', this.onKeyDown);
  }

  /** True while a click on the map places soldiers instead of selecting. */
  public get placing(): boolean {
    return this.unitKind !== null;
  }

  /** Opens the menu; the first time, resources become unlimited. Call for `debug.admin()`. */
  public open(): void {
    this.update(this.targets.currentWorld());
    if (this.unlimited === null) this.setUnlimited(true);
    this.panel.setOpen(true);
    this.show(this.targets.currentWorld());
  }

  /** Closes the menu and stops placing; resources stay as they are. */
  public close(): void {
    this.unitKind = null;
    this.panel.setOpen(false);
  }

  /** Closes the menu and ends unlimited resources. Call for `debug.admin(false)`. */
  public leave(): void {
    this.close();
    if (this.unlimited) this.setUnlimited(false);
    this.unlimited = null;
  }

  /** Follows a new map and refreshes the open menu. Call once per frame. */
  public update(world: World): void {
    if (world !== this.world) {
      this.world = world;
      this.owner = world.homeSlot;
      this.unitKind = null;
      if (this.unlimited) this.setUnlimited(true);
    }
    // A build tool chosen since takes the clicks over.
    if (this.targets.builder.tool !== null) this.unitKind = null;
    if (this.panel.open) this.show(world);
  }

  private show(world: World): void {
    const sides = sidesOf(world);
    const key = sides.map((side) => side.owner).join();
    if (key !== this.sideKey) {
      this.sideKey = key;
      this.panel.setSides(sides);
      if (!sides.some((side) => side.owner === this.owner)) this.owner = world.homeSlot;
    }
    const { owner, count, unitKind } = this;
    const finished = world.researchOf(world.homeSlot)?.finished.length ?? 0;
    this.panel.update({
      unlimited: world.economy.unlimited, owner, count, unitKind,
      allResearched: finished === TECHNOLOGY_LIST.length, mapShown: this.targets.mapShown(),
    });
  }

  private setUnlimited(unlimited: boolean): void {
    this.unlimited = unlimited;
    this.apply({ type: 'setUnlimited', unlimited });
  }

  private grant(kinds: readonly ResourceKind[]): void {
    for (const kind of kinds) this.apply({ type: 'grantResource', kind, amount: GRANT_AMOUNT });
  }

  /** Chooses `kind` for the next clicks, or drops it when it is chosen. */
  private choose(kind: UnitKind): void {
    this.targets.dropTool();
    this.unitKind = kind === this.unitKind ? null : kind;
  }

  private placeAt(tile: TileCoord | null): void {
    const { owner, count, unitKind } = this;
    if (unitKind === null || !tile) return;
    this.apply({ type: 'placeUnits', owner, unitKind, count, tx: tile.tx, ty: tile.ty });
  }

  private apply(command: AdminCommand): void {
    const result = this.targets.currentWorld().applyAdmin(command);
    if (!result.ok) this.targets.onMessage(() => FAILURES[result.reason]);
  }

  private readonly onKeyDown = (event: Event): void => {
    if ((event as KeyboardEvent).code !== 'Escape' || event.defaultPrevented || !this.placing) return;
    event.preventDefault();
    this.unitKind = null;
  };
}

/** The player, then the other players still in the match; the raiders where there are none. */
function sidesOf(world: World): AdminSide[] {
  const others = world.players.filter((slot) => slot !== world.homeSlot && !world.outcome.out.includes(slot));
  const enemies = others.map((owner, i) => ({ owner, name: others.length > 1 ? `Enemy ${i + 1}` : 'Enemy' }));
  return [{ owner: world.homeSlot, name: 'Mine' }, ...(world.isWar ? enemies : [{ owner: RAIDERS, name: 'Raiders' }])];
}
