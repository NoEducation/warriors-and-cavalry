import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Translator } from '../src/i18n/translator';
import type { TextScope } from '../src/i18n/text-scope';
import type { WorkerWait } from '../src/sim/worker-forecast';
import { type WorkerSign, WorkerSigns } from '../src/ui/worker-signs';
import { FakeElement, installFakeDocument } from './fake-dom';

let made: FakeElement[];
let texts: TextScope;
let signs: WorkerSigns;

beforeEach(() => {
  made = installFakeDocument();
  Object.assign(document, { getElementById: () => null });
  const parent = Object.assign(new FakeElement('body'), { insertBefore: () => {} });
  texts = new Translator('en').scope();
  signs = new WorkerSigns(parent as unknown as HTMLElement, texts);
});
afterEach(() => vi.unstubAllGlobals());

const sign = (wait: WorkerWait, words = true): WorkerSign => ({ buildingId: 7, x: 10.4, y: 20, wait, words, pointed: false });
/** The shown text of the sign element made first. */
const shown = (): string => made[1].children.filter((part) => !part.hidden && part.className !== 'symbol').map((part) => part.textContent).join(' ');

describe('WorkerSigns', () => {
  it('says the reason and the seconds left', () => {
    signs.update([sign({ reason: 'coming', ticks: 118 })]);
    expect(shown()).toBe('Next peasant in 12 s');
    signs.update([sign({ reason: 'onTheWay', ticks: 30 })]);
    expect(shown()).toBe('Peasant arrives in 3 s');
    expect(made[1].className).toBe('worker-sign onTheWay');
  });

  it('shows only the seconds without words, and no time where none is known', () => {
    signs.update([sign({ reason: 'coming', ticks: 118 }, false)]);
    expect(shown()).toBe('12 s');
    signs.update([sign({ reason: 'noHousing', ticks: null })]);
    expect(shown()).toBe('No free housing');
    signs.update([sign({ reason: 'cutOff', ticks: 90 })]);
    expect(shown()).toBe('Way blocked');
  });

  it('takes a sign away once its building needs none', () => {
    signs.update([sign({ reason: 'coming', ticks: 1 })]);
    signs.update([]);
    expect(made[1].removed).toBe(true);
  });
});
