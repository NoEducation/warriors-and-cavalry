// Kinds of wild animals and what each is like: herd size, pace, rest, how far it roams and how near a person spooks it.
import type { StepPace } from './step-walker';

export const AnimalKind = { Deer: 1, Wolf: 2 } as const;
export type AnimalKind = (typeof AnimalKind)[keyof typeof AnimalKind];

/** Every animal kind, in checksum order. */
export const ANIMAL_KIND_LIST: readonly AnimalKind[] = Object.freeze([AnimalKind.Deer, AnimalKind.Wolf]);

/** Static description of an animal kind. Distances are whole tiles, times are ticks. */
export interface AnimalKindInfo {
  readonly name: string;
  /** Fewest and most animals in one herd or pack. */
  readonly minGroup: number;
  readonly maxGroup: number;
  /** Ticks for one step, straight or diagonal. */
  readonly pace: StepPace;
  /** Shortest and longest rest between two walks, in ticks. */
  readonly minRest: number;
  readonly maxRest: number;
  /** Farthest a leader strays from where it stands when it picks a new goal, in tiles (it has no home). */
  readonly roamRadius: number;
  /** How many tiles it keeps from buildings: it flees one nearer than this. Only buildings scare animals, people do not. */
  readonly shyness: number;
}

/** Frozen; tune by editing the source. */
export const ANIMAL_KINDS: Readonly<Record<AnimalKind, AnimalKindInfo>> = Object.freeze({
  [AnimalKind.Deer]: Object.freeze({
    name: 'Deer',
    minGroup: 3,
    maxGroup: 5,
    pace: Object.freeze({ straightStepTicks: 6, diagonalStepTicks: 9 }),
    minRest: 30,
    maxRest: 120,
    roamRadius: 6,
    shyness: 4,
  }),
  [AnimalKind.Wolf]: Object.freeze({
    name: 'Wolf',
    minGroup: 2,
    maxGroup: 3,
    pace: Object.freeze({ straightStepTicks: 4, diagonalStepTicks: 6 }),
    minRest: 10,
    maxRest: 50,
    roamRadius: 12,
    shyness: 7,
  }),
});
