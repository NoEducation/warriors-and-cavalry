import { describe, expect, it } from 'vitest';
import { matchEndText, onlineFailureText } from '../src/game/match-end-text';

describe('matchEndText', () => {
  it('names each way a match ends', () => {
    expect(matchEndText({ kind: 'desynced', tick: 40 })).toContain('out of sync');
    expect(matchEndText({ kind: 'opponentLeft', reason: 'left' })).toBe('Your opponent left the match.');
    expect(matchEndText({ kind: 'opponentLeft', reason: 'disconnected' })).toBe('Your opponent lost their connection.');
    expect(matchEndText({ kind: 'aborted', reason: 'ReadyTimeout' })).toBe('Your opponent never got ready.');
    expect(matchEndText({ kind: 'connectionLost', reason: 'x' })).toContain('connection');
    expect(matchEndText({ kind: 'protocolError', reason: 'x' })).toContain('does not understand');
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
  });
});
