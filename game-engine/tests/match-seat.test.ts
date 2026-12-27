import { describe, expect, it } from 'vitest';
import { fitSeats, type MatchSeat, seatsProblem } from '../src/sim/match-seat';

const seat = (slot: number, team: number, computer: MatchSeat['computer'] = 'medium'): MatchSeat => ({ slot, team, computer });

describe('seatsProblem', () => {
  it('needs two players in two teams', () => {
    expect(seatsProblem([seat(0, 1, null)])).toBe('tooFewPlayers');
    expect(seatsProblem([seat(0, 2, null), seat(1, 2)])).toBe('oneTeam');
    expect(seatsProblem([seat(0, 1, null), seat(1, 2), seat(2, 2)])).toBeNull();
  });
});

describe('fitSeats', () => {
  it('keeps the chosen sites where the map has them, in slot order', () => {
    expect(fitSeats([seat(3, 1, null), seat(1, 2)], 4)).toEqual([seat(1, 2), seat(3, 1, null)]);
  });

  it('leaves computers out before people when sites run short', () => {
    expect(fitSeats([seat(0, 1), seat(1, 2), seat(3, 1, null)], 2)).toEqual([seat(0, 1), seat(1, 1, null)].map((s) => ({ ...s, team: s.slot + 1 })));
  });
});
