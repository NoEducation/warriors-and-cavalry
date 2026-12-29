import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EN } from '../src/i18n/messages';
import { Translator } from '../src/i18n/translator';
import type { MatchSeat } from '../src/sim/match-seat';
import { MatchLobby } from '../src/ui/match-lobby';
import type { MapChart } from '../src/ui/seat-map';
import type { SetupChoice } from '../src/ui/setup-panel';
import { FakeElement, installFakeDocument } from './fake-dom';
import { flatMatchMap } from './match-world';

const YOU: MatchSeat = { slot: 0, team: 1, computer: null };
const RIVAL: MatchSeat = { slot: 1, team: 2, computer: 'medium' };

/** A flat map with `count` castle sites. */
const chartOf = (count: number): MapChart => ({
  map: flatMatchMap(),
  treeTiles: new Uint32Array([5]),
  homeAreas: Array.from({ length: count }, (_, slot) => ({ slot, cx: 20 + slot * 20, cy: 30, radius: 10 })),
});

let made: FakeElement[] = [];

/** An open lobby whose charts arrive when the test calls the last `show`. */
class OpenLobby {
  public readonly started: SetupChoice[] = [];
  public readonly asked: { seed: number | null; show: (chart: MapChart | null) => void }[] = [];
  public readonly left: (readonly MatchSeat[])[] = [];
  public readonly lobby: MatchLobby;

  public constructor(seats: readonly MatchSeat[] = [YOU, RIVAL]) {
    this.lobby = new MatchLobby(new FakeElement('div') as unknown as HTMLElement, {
      title: (m) => m.menu.entries.computer,
      icon: 'knight',
      seats,
      seedText: '7',
      parseSeed: (text) => (/^\d+$/.test(text) ? Number(text) : null),
      randomSeed: () => 99,
      charts: (seed, show) => this.asked.push({ seed, show }),
      texts: new Translator('en').scope(),
      onStart: (choice) => this.started.push(choice),
      onBack: (_seed, _level, left) => this.left.push(left),
    });
  }

  public chart(chart: MapChart | null): void {
    this.asked.at(-1)!.show(chart);
  }
}

const sites = (): FakeElement[] => made.filter((e) => e.className === 'site' && !e.removed);
const row = (index: number, part: string): FakeElement =>
  made.filter((e) => e.className === 'seat-row')[index].children.find((e) => e.className === part)!;
const button = (text: string): FakeElement => made.findLast((e) => e.tagName === 'button' && e.textContent === text)!;
const click = (element: FakeElement): void => void element.dispatchEvent(new Event('click'));
const status = (): string | null => made.find((e) => e.className === 'status')!.textContent;

describe('MatchLobby', () => {
  beforeEach(() => {
    made = installFakeDocument();
    // A canvas that cannot draw: the lobby works without its picture.
    Object.defineProperty(FakeElement.prototype, 'getContext', { value: () => null, configurable: true });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('starts you on the site you press, the computer there taking yours', () => {
    const open = new OpenLobby();
    open.chart(chartOf(4));
    click(sites()[1]);
    click(button(EN.menu.setup.start));
    expect(open.started).toEqual([{ seed: 7, level: 'medium', seats: [{ ...YOU, slot: 1 }, { ...RIVAL, slot: 0 }] }]);
  });

  it('swaps you with a computer at one press, also while another player is selected', () => {
    const open = new OpenLobby();
    open.chart(chartOf(4));
    click(row(2, 'add'));
    click(row(2, 'swap'));
    expect(row(0, 'name').attributes['aria-pressed']).toBe('true');
    click(button(EN.menu.setup.start));
    expect(open.started[0].seats?.map((seat) => seat.slot)).toEqual([2, 1, 0]);
  });

  it('offers the swap on computers only', () => {
    new OpenLobby();
    expect([0, 1, 2].map((index) => row(index, 'swap').hidden)).toEqual([true, false, true]);
    expect(row(1, 'swap').attributes.title).toBe('Swap places with Computer 1');
  });

  it('places the computer that was just added, or whose name was pressed', () => {
    const open = new OpenLobby();
    open.chart(chartOf(4));
    click(row(2, 'add'));
    click(sites()[3]);
    click(row(1, 'name'));
    click(sites()[2]);
    click(row(2, 'levels').children[2]);
    click(row(2, 'teams').children[1]);
    click(button(EN.menu.setup.start));
    expect(open.started[0].seats).toEqual([YOU, { ...RIVAL, slot: 2 }, { slot: 3, team: 2, computer: 'hard' }]);
  });

  it('shows the lord beside you only', () => {
    new OpenLobby();
    expect([0, 1, 2, 3].map((index) => made.filter((e) => e.className === 'seat-row')[index].dataset.you)).toEqual(['true', 'false', 'false', 'false']);
  });

  it('does not start without a rival, and says why', () => {
    const open = new OpenLobby();
    click(row(1, 'teams').children[0]);
    expect(status()).toBe(EN.menu.lobby.oneTeam);
    click(row(1, 'remove'));
    expect(status()).toBe(EN.menu.lobby.tooFewPlayers);
    expect(button(EN.menu.setup.start).disabled).toBe(true);
    click(button(EN.menu.setup.start));
    expect(open.started).toEqual([]);
  });

  it('asks for the map of a rolled seed and keeps the sites shut until it is there', () => {
    const open = new OpenLobby();
    open.chart(chartOf(4));
    click(made.find((e) => e.className === 'dice')!);
    expect(open.asked.map(({ seed }) => seed)).toEqual([7, 99]);
    expect(sites().every((site) => site.disabled)).toBe(true);
    open.chart(chartOf(2));
    expect(sites()).toHaveLength(2);
    expect(row(2, 'add').disabled).toBe(true); // no site left for a third player
  });

  it('can start when the map could not be drawn', () => {
    const open = new OpenLobby();
    open.chart(null);
    click(button(EN.menu.setup.start));
    expect(open.started).toHaveLength(1);
  });

  it('hands its seats back on Back and gives up the chart when removed', () => {
    const open = new OpenLobby();
    click(row(2, 'add'));
    click(button(EN.menu.setup.back));
    open.lobby.remove();
    expect(open.left[0]).toHaveLength(3);
    expect(open.asked.at(-1)!.seed).toBeNull();
  });
});
