import { describe, expect, it } from 'vitest';
import { decidedEnd, type EndText, matchEndText as endTextOf, onlineFailureText as failureTextOf, type OnlineFailure } from '../src/game/match-end-text';
import { EN, PL } from '../src/i18n/messages';
import type { MatchEnd } from '../src/multiplayer/match-events';

/** `text` read in English. */
function read(text: EndText): { title: string; detail: string } {
  return { title: text.title(EN), detail: text.detail(EN) };
}

/** The end panel's English text for `end`. */
function matchEndText(end: MatchEnd): { title: string; detail: string } {
  return read(endTextOf(end));
}

/** The English sentence for `failure`. */
function onlineFailureText(failure: OnlineFailure): string {
  return failureTextOf(failure)(EN);
}

describe('matchEndText', () => {
  it('names each way a match ends, with a title', () => {
    expect(matchEndText({ kind: 'decided', outcome: 'victory' })).toEqual({ title: 'Victory', detail: 'Victory! The rival keep has fallen' });
    expect(matchEndText({ kind: 'decided', outcome: 'defeat' }).title).toBe('Defeat');
    expect(matchEndText({ kind: 'decided', outcome: 'draw' })).toEqual({ title: 'Draw', detail: 'Draw: no castle stands' });
    expect(matchEndText({ kind: 'desynced', tick: 40 })).toEqual({
      title: 'Out of sync',
      detail: expect.stringContaining('tick 40') as string,
    });
    expect(matchEndText({ kind: 'opponentLeft', reason: 'left' })).toEqual({ title: 'Opponent left', detail: 'Your opponent left the match.' });
    expect(matchEndText({ kind: 'opponentLeft', reason: 'disconnected' }).detail).toBe('Your opponent lost their connection.');
    expect(matchEndText({ kind: 'aborted', reason: 'ReadyTimeout' })).toEqual({ title: 'Match cancelled', detail: 'Your opponent never got ready.' });
    expect(matchEndText({ kind: 'aborted', reason: 'ChecksumStalled' })).toEqual({
      title: 'Match stopped',
      detail: 'One of the games stopped checking in with the server, so the match was stopped.',
    });
    expect(matchEndText({ kind: 'aborted', reason: 'ServerError' }).title).toBe('Match ended');
    expect(matchEndText({ kind: 'connectionLost', reason: 'x' }).title).toBe('Connection lost');
    expect(matchEndText({ kind: 'protocolError', reason: 'x' })).toEqual({
      title: 'Version problem',
      detail: expect.stringContaining('does not understand') as string,
    });
  });
});

describe('decidedEnd', () => {
  it('is null while the match plays', () => {
    expect(decidedEnd({ phase: 'playing', winners: [], out: [], beaten: [] }, 0)).toBeNull();
  });

  it('is a victory for the winner and a defeat for the other', () => {
    const outcome = { phase: 'ended', winners: [1], out: [0], beaten: [0] } as const;
    expect(decidedEnd(outcome, 1)).toEqual({ kind: 'decided', outcome: 'victory' });
    expect(decidedEnd(outcome, 0)).toEqual({ kind: 'decided', outcome: 'defeat' });
  });

  it('is a defeat for a slot already out while others play on', () => {
    expect(decidedEnd({ phase: 'playing', winners: [], out: [0], beaten: [0] }, 0)).toEqual({ kind: 'decided', outcome: 'defeat' });
  });

  it('is a draw when no castle stands', () => {
    expect(decidedEnd({ phase: 'ended', winners: [], out: [0, 1], beaten: [0, 1] }, 0)).toEqual({ kind: 'decided', outcome: 'draw' });
  });
});

describe('onlineFailureText', () => {
  it('tells a version mismatch from another refusal', () => {
    expect(onlineFailureText({ _tag: 'HubCallFailed', method: 'Hello', message: 'HubException: ProtocolMismatch:2' })).toContain(
      'different versions',
    );
    expect(onlineFailureText({ _tag: 'HubCallFailed', method: 'JoinQuickMatch', message: 'AlreadyInMatch' })).toContain(
      'JoinQuickMatch',
    );
    expect(onlineFailureText({ _tag: 'ServerUnreachable', message: 'x' })).toContain('could not be reached');
    expect(onlineFailureText({ _tag: 'HubCallFailed', method: 'MatchReady', message: 'ServerError' })).toBe(
      'The connection to the game server was lost.',
    );
  });

  it('explains a Hello refused for too many connections or a full server', () => {
    expect(onlineFailureText({ _tag: 'HubCallFailed', method: 'Hello', message: 'TooManyConnections' })).toBe(
      'Too many connections from your network. Close another tab and try again.',
    );
    expect(onlineFailureText({ _tag: 'HubCallFailed', method: 'Hello', message: 'ServerFull' })).toBe(
      'The server is full right now. Try again later.',
    );
  });
});

describe('match end text in Polish', () => {
  it('says how the match ended', () => {
    const victory = endTextOf({ kind: 'decided', outcome: 'victory' });
    expect([victory.title(PL), victory.detail(PL)]).toEqual(['Zwycięstwo', 'Zwycięstwo! Twierdza rywala upadła']);
    expect(endTextOf({ kind: 'desynced', tick: 40 }).detail(PL)).toContain('40');
    expect(endTextOf({ kind: 'aborted', reason: 'Odd' }).detail(PL)).toContain('Odd');
    expect(failureTextOf({ _tag: 'ServerUnreachable', message: 'x' })(PL)).toBe('Nie można połączyć się z serwerem gry.');
  });
});
