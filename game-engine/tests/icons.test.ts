import { describe, expect, it } from 'vitest';
import { ICONS, type IconName, RESOURCE_ICONS, UNIT_ICONS, iconSvg } from '../src/ui/icons';
import { UNIT_KIND_LIST, UnitKind } from '../src/sim/unit-kind';
import { BUILD_CATEGORIES, BUILD_TOOLS } from '../src/ui/build-tool';
import { RESOURCE_KINDS, ResourceKind } from '../src/sim/resource-kind';

describe('ICONS', () => {
  it('draws the Knight with its own icon', () => {
    expect(UNIT_ICONS[UnitKind.Knight]).toBe('knight');
  });

  it('draws every icon with some markup', () => {
    for (const [name, markup] of Object.entries(ICONS)) expect(markup.length, name).toBeGreaterThan(0);
  });

  it('has an icon for every build tool, category tab, resource and soldier kind', () => {
    const used: IconName[] = [
      ...BUILD_TOOLS.map((e) => e.icon),
      ...BUILD_CATEGORIES.map((c) => c.icon),
      ...RESOURCE_KINDS.map((k) => RESOURCE_ICONS[k]),
      ...UNIT_KIND_LIST.map((k) => UNIT_ICONS[k]),
      'peasant',
    ];
    for (const name of used) expect(Object.keys(ICONS)).toContain(name);
  });
});

describe('goods icons', () => {
  it('draws a sword for swords and a breastplate for armour', () => {
    expect(RESOURCE_ICONS[ResourceKind.Swords]).toBe('sword');
    expect(RESOURCE_ICONS[ResourceKind.Armour]).toBe('armour');
    expect(iconSvg('sword')).toContain('<svg');
    expect(iconSvg('armour')).toContain('<svg');
  });
});

describe('start menu icons', () => {
  it('has the start menu icons', () => {
    for (const name of ['play', 'swords', 'globe', 'dice', 'crest'] as const) {
      expect(ICONS[name].length, name).toBeGreaterThan(0);
    }
  });
});

describe('iconSvg', () => {
  it('wraps an icon in a 16 by 16 svg hidden from screen readers', () => {
    const svg = iconSvg('wood');
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('viewBox="0 0 16 16"');
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).toContain(ICONS.wood);
    expect(svg.endsWith('</svg>')).toBe(true);
  });
});
