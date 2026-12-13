import { describe, expect, it } from 'vitest';
import { parseLevel } from '../src/game/level-choice';

describe('parseLevel', () => {
  it.each([['?level=easy', 'easy'], ['?level=hard', 'hard'], ['?level=medium', 'medium']])('reads %s', (search, level) => {
    expect(parseLevel(search)).toBe(level);
  });
  it.each(['', '?level=', '?level=Hard', '?level=extreme', '?level= hard'])('falls back to medium for %j', (search) => {
    expect(parseLevel(search)).toBe('medium');
  });
});
