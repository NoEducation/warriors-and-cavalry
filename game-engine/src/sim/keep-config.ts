import { ObjectKind } from './object-kind';
import { resources } from './resource-kind';

export interface KeepLimits {
  readonly soldiers: number;
  readonly workplaces: Readonly<Partial<Record<ObjectKind, number>>>;
}

export const KEEP_CONFIG = Object.freeze({
  cost: resources(80, 80, 0),
  base: Object.freeze({
    soldiers: 100,
    workplaces: Object.freeze({
      [ObjectKind.WoodcutterHut]: 10,
      [ObjectKind.Quarry]: 5,
      [ObjectKind.IronMine]: 3,
    }),
  }),
  upgraded: Object.freeze({
    soldiers: 150,
    workplaces: Object.freeze({
      [ObjectKind.WoodcutterHut]: 14,
      [ObjectKind.Quarry]: 7,
      [ObjectKind.IronMine]: 5,
    }),
  }),
});
