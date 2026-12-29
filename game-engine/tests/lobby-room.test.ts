import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EN } from '../src/i18n/messages';
import { Translator } from '../src/i18n/translator';
import { LobbyRoom, type LobbyRoomView } from '../src/ui/lobby-room';
import type { MapChart } from '../src/ui/seat-map';
import { FakeElement, installFakeDocument } from './fake-dom';
import { flatMatchMap } from './match-world';

/** Ann hosts, Bob joined, and a computer plays row 2. */
const VIEW: LobbyRoomView = {
  revision: 5,
  name: 'Evening',
  seed: 7,
  hostPlayerId: 'ann',
  capacity: 4,
  members: [
    { playerId: 'ann', displayName: 'Ann', row: 0, slot: 0, team: 1 },
    { playerId: 'bob', displayName: 'Bob', row: 1, slot: 1, team: 2 },
  ],
  computers: [{ row: 2, slot: 2, team: 3, level: 'hard' }],
};

const chartOf = (count: number): MapChart => ({
  map: flatMatchMap(),
  treeTiles: new Uint32Array(),
  homeAreas: Array.from({ length: count }, (_, slot) => ({ slot, cx: 20 + slot * 20, cy: 30, radius: 10 })),
});

let made: FakeElement[] = [];

/** A room `playerId` looks at, noting what it asks the server for. */
class OpenRoom {
  public readonly asked: unknown[][] = [];
  public readonly charts: { seed: number | null; show: (chart: MapChart | null) => void }[] = [];
  public readonly room: LobbyRoom;

  public constructor(playerId: string, view: LobbyRoomView = VIEW) {
    this.room = new LobbyRoom(new FakeElement('div') as unknown as HTMLElement, view, {
      playerId,
      parseSeed: (text) => (/^\d+$/.test(text) ? Number(text) : null),
      randomSeed: () => 99,
      charts: (seed, show) => this.charts.push({ seed, show }),
      onMove: (row, slot) => this.asked.push(['move', row, slot]),
      onTeam: (row, team) => this.asked.push(['team', row, team]),
      onComputer: (row, level) => this.asked.push(['computer', row, level]),
      onMap: (seed, sites) => this.asked.push(['map', seed, sites]),
      onLeave: () => this.asked.push(['leave']),
      onStart: () => this.asked.push(['start']),
      texts: new Translator('en').scope(),
    });
  }

  public chart(count: number): void {
    this.charts.at(-1)!.show(chartOf(count));
  }
}

const row = (index: number, part: string): FakeElement =>
  made.filter((e) => e.className === 'seat-row')[index].children.find((e) => e.className === part)!;
const nameOf = (index: number): string | null => row(index, 'name').children.at(-1)!.textContent;
const sites = (): FakeElement[] => made.filter((e) => e.className === 'site' && !e.removed);
const click = (element: FakeElement): void => void element.dispatchEvent(new Event('click'));
const start = (): FakeElement => made.findLast((e) => e.className === 'primary')!;
const status = (): string | null => made.find((e) => e.className === 'status')!.textContent;

describe('LobbyRoom', () => {
  beforeEach(() => {
    made = installFakeDocument();
    Object.defineProperty(FakeElement.prototype, 'getContext', { value: () => null, configurable: true });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('names everyone, with the lord on your own row', () => {
    new OpenRoom('bob');
    expect([0, 1, 2].map(nameOf)).toEqual(['Ann (host)', 'Bob (you)', 'Computer 2']);
    expect(row(3, 'add').textContent).toBe(EN.lobby.openSlot);
    expect(made.filter((e) => e.className === 'seat-row').map((e) => e.dataset.you)).toEqual(['false', 'true', 'false', 'false']);
  });

  it('lets a guest choose only their own site and team', () => {
    const open = new OpenRoom('bob');
    open.chart(4);
    click(sites()[3]);
    click(row(1, 'teams').children[0]);
    expect(open.asked).toEqual([['move', 1, 3], ['team', 1, 1]]);
    for (const index of [0, 2]) expect(row(index, 'teams').children.every((button) => button.disabled)).toBe(true);
    expect(row(2, 'levels').children.every((button) => button.disabled)).toBe(true);
    expect([row(2, 'remove').hidden, row(3, 'add').disabled, start().hidden]).toEqual([true, true, true]);
  });

  it('opens only the free castle sites to a move, and your own', () => {
    const open = new OpenRoom('bob');
    open.chart(4);
    expect(sites().map((site) => site.disabled)).toEqual([true, false, true, false]);
    expect([0, 1, 2, 3].every((index) => row(index, 'swap').hidden)).toBe(true);
    open.room.show({ ...VIEW, revision: 6, computers: [] });
    expect(sites().map((site) => site.disabled)).toEqual([true, false, false, false]);
  });

  it('says that nobody can move while every castle site is taken', () => {
    const open = new OpenRoom('ann', { ...VIEW, capacity: 3 });
    open.chart(3);
    expect(status()).toBe(EN.lobby.noFreeSite);
  });

  it('lets the host place, change, add and remove computers', () => {
    const open = new OpenRoom('ann');
    open.chart(4);
    click(row(2, 'name'));
    click(sites()[3]);
    click(row(2, 'levels').children[0]);
    click(row(2, 'remove'));
    click(row(3, 'add'));
    expect(open.asked).toEqual([['move', 2, 3], ['computer', 2, 'easy'], ['computer', 2, null], ['computer', 3, 'hard']]);
  });

  it('starts only on the map the server knows', () => {
    const open = new OpenRoom('ann');
    expect(start().disabled).toBe(true); // not drawn yet
    open.chart(3); // the server still says four sites
    expect(open.asked).toEqual([['map', 7, 3]]);
    expect(start().disabled).toBe(true);
    open.room.show({ ...VIEW, revision: 6, capacity: 3 });
    click(start());
    expect(open.asked.at(-1)).toEqual(['start']);
    click(made.find((e) => e.className === 'dice')!);
    expect(start().disabled).toBe(true);
    open.chart(4);
    expect(open.asked.at(-1)).toEqual(['map', 99, 4]);
  });

  it('draws the map the host chose for a guest', () => {
    const open = new OpenRoom('bob');
    open.room.show({ ...VIEW, revision: 6, seed: 42 });
    expect(open.charts.map(({ seed }) => seed)).toEqual([7, 42]);
  });

  it('drops news older than what it shows', () => {
    const open = new OpenRoom('ann');
    open.room.show({ ...VIEW, revision: 7, computers: [] });
    open.room.show({ ...VIEW, revision: 6 });
    expect(row(2, 'name').hidden).toBe(true);
  });

  it('says why it cannot start, and what the server refused until something changes', () => {
    const open = new OpenRoom('ann', { ...VIEW, members: [VIEW.members[0]], computers: [] });
    expect(status()).toBe(EN.lobby.waitingForSecond);
    open.room.setMessage((m) => m.lobby.refusals.SiteTaken);
    expect(status()).toBe(EN.lobby.refusals.SiteTaken);
    open.room.show({ ...VIEW, revision: 6 });
    expect(status()).not.toBe(EN.lobby.refusals.SiteTaken);
  });
});
