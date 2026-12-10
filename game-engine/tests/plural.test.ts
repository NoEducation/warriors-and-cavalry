import { describe, expect, it } from 'vitest';
import { formatNumber, plural } from '../src/i18n/plural';

const TREES = { one: 'drzewo', few: 'drzewa', many: 'drzew' };

describe('plural', () => {
  it('picks the three Polish forms', () => {
    const cases: [number, string][] = [
      [0, 'drzew'], [1, 'drzewo'], [2, 'drzewa'], [4, 'drzewa'], [5, 'drzew'], [12, 'drzew'],
      [14, 'drzew'], [21, 'drzew'], [22, 'drzewa'], [25, 'drzew'], [112, 'drzew'],
    ];
    for (const [count, form] of cases) expect(plural('pl', count, TREES), String(count)).toBe(form);
  });

  it('uses one and many in English, never few', () => {
    const forms = { one: 'tree', few: 'WRONG', many: 'trees' };
    expect([0, 1, 2].map((n) => plural('en', n, forms))).toEqual(['trees', 'tree', 'trees']);
  });

  it('uses many when a Polish few form is not given', () => {
    expect(plural('pl', 3, { one: 'x', many: 'y' })).toBe('y');
  });
});

describe('formatNumber', () => {
  it('separates thousands the way each language does', () => {
    expect(formatNumber('en', 12500)).toBe('12,500');
    expect(formatNumber('pl', 12500)).toBe(new Intl.NumberFormat('pl').format(12500));
  });
});
