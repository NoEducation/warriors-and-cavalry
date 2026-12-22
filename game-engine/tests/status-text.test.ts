import { describe, expect, it } from 'vitest';
import { EN, PL } from '../src/i18n/messages';
import type { ProductionStatus } from '../src/sim/production';
import { peasantCountText, productionStatusText } from '../src/ui/status-text';

describe('peasantCountText', () => {
  it('shows workers over the worker limit, with no idle count', () => {
    expect(peasantCountText({ count: 3, housing: 8 })).toBe('3/8');
    expect(peasantCountText({ count: 0, housing: 0 })).toBe('0/0');
    expect(peasantCountText({ count: 4, housing: 4 })).toBe('4/4');
  });
});

describe('productionStatusText', () => {
  it('names every production status', () => {
    const expected: Record<ProductionStatus, string> = {
      working: 'working',
      noTrees: 'no free trees',
      noInput: 'needs iron',
      workerFetching: 'fetching iron',
      storageFull: 'storage full',
      noWorker: 'no worker',
      workerOnTheWay: 'worker on the way',
      workerDelivering: 'worker delivering',
      workerCannotReach: 'worker cannot reach',
      workplaceDangerous: 'too dangerous',
    };
    for (const [status, text] of Object.entries(expected)) {
      expect(productionStatusText(status as ProductionStatus)(EN)).toBe(text);
    }
  });

  it('names them in Polish too', () => {
    expect(productionStatusText('workerOnTheWay')(PL)).toBe('pracownik w drodze');
    expect(productionStatusText('storageFull')(PL)).toBe('skład pełny');
    expect(productionStatusText('noInput')(PL)).toBe('brak żelaza');
    expect(productionStatusText('workerFetching')(PL)).toBe('przynosi żelazo');
    expect(productionStatusText('workplaceDangerous')(PL)).toBe('zbyt niebezpiecznie');
  });
});
