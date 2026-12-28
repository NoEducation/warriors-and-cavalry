import { expect, it, vi } from 'vitest';
import type { Sprite } from 'three';
import { ProductionLabels } from '../src/render/production-labels';
import { Economy } from '../src/sim/economy';
import { ObjectKind } from '../src/sim/object-kind';
import { ResourceKind } from '../src/sim/resource-kind';
import { World } from '../src/sim/world';
import { flatMatchMap } from './match-world';

it('shows only credited food over the farm, rises, fades and releases the label', () => {
  const economy = new Economy();
  const world = new World(flatMatchMap(), economy);
  const farm = world.spawn(ObjectKind.WheatFarm, 10, 20);
  const labels = new ProductionLabels(world);
  const fillText = vi.fn();
  const context = { strokeText: vi.fn(), fillText };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) });
  try {
    economy.add(ResourceKind.Food, 149);
    economy.deposit(farm.id, ResourceKind.Food, 3);
    economy.deposit(farm.id, ResourceKind.Food, 3);
    labels.update(world, 0);
    expect(labels.object.children).toHaveLength(1);
    expect(fillText.mock.calls[0][0]).toBe('+1');
    const sprite = labels.object.children[0] as Sprite;
    expect([sprite.position.x, sprite.position.z]).toEqual([12, 22]);
    const y = sprite.position.y;
    for (let i = 0; i < 9; i++) world.tick();
    labels.update(world, 0);
    expect(sprite.position.y).toBeGreaterThan(y);
    expect(sprite.material.opacity).toBeCloseTo(0.75);
    for (let i = 0; i < 9; i++) world.tick();
    labels.update(world, 0);
    expect(labels.object.children).toHaveLength(0);
  } finally {
    labels.dispose();
    vi.unstubAllGlobals();
  }
});
