import { describe, expect, it } from 'vitest';
import { SeatPlan } from '../src/ui/seat-plan';

const you = { slot: 0, team: 1, computer: null };
const rival = { slot: 1, team: 2, computer: 'medium' } as const;
const slots = (plan: SeatPlan): (number | null)[] => [0, 1, 2, 3].map((row) => plan.at(row)?.slot ?? null);

describe('SeatPlan', () => {
  it('moves a player to a free site and swaps with whoever holds a taken one', () => {
    const plan = new SeatPlan([you, rival]);
    plan.move(0, 3);
    expect(slots(plan)).toEqual([3, 1, null, null]);
    plan.move(1, 3);
    expect(slots(plan)).toEqual([1, 3, null, null]);
    plan.move(1, 3); // to where they already are
    expect(slots(plan)).toEqual([1, 3, null, null]);
  });

  it('gives a new computer the first free site and team, up to the map\'s sites', () => {
    const plan = new SeatPlan([{ ...you, slot: 1 }, { ...rival, slot: 3, team: 3 }]);
    plan.addComputer(3, 'hard');
    expect(plan.at(3)).toEqual({ slot: 0, team: 2, computer: 'hard' });
    plan.addComputer(2, 'easy');
    expect(plan.at(2)).toEqual({ slot: 2, team: 4, computer: 'easy' });
    expect(plan.hasRoom).toBe(false);
  });

  it('never takes the person away', () => {
    const plan = new SeatPlan([you, rival]);
    plan.remove(0);
    plan.remove(1);
    expect(plan.seats).toEqual([you]);
  });

  it('fits fewer castle sites: the last computers go and the others move to sites the map has', () => {
    const plan = new SeatPlan([{ ...you, slot: 3 }, { ...rival, slot: 1 }, { slot: 0, team: 3, computer: 'easy' }]);
    plan.fitSites(2);
    expect(slots(plan)).toEqual([0, 1, null, null]);
    expect(plan.hasRoom).toBe(false);
    plan.addComputer(2, 'easy');
    expect(plan.at(2)).toBeNull();
  });
});
