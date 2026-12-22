// The ids of the parts animals are drawn from.

/** Each part is one instanced mesh for all animals; the number is only an id. */
export const AnimalPart = {
  DeerBody: 0,
  DeerHead: 1,
  DeerLeg: 2,
  Antlers: 3,
  DeerTail: 4,
  WolfBody: 5,
  WolfHead: 6,
  WolfLeg: 7,
  WolfTail: 8,
  DeerNeck: 9,
  DeerShin: 10,
  WolfShin: 11,
} as const;
export type AnimalPart = (typeof AnimalPart)[keyof typeof AnimalPart];
