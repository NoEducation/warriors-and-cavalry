// What the player is told when the server refuses a lobby call. Pure.
import type { RefusalCode } from '../i18n/en/lobby';
import type { TextPick } from '../i18n/messages';

/** Every refusal code the server sends for lobby calls (docs/multiplayer-protocol.md, *Refusals*). */
const REFUSAL_CODES: readonly RefusalCode[] = Object.freeze([
  'LobbyFull',
  'LobbyGone',
  'BuildMismatch',
  'NotHost',
  'NotEnoughPlayers',
  'AlreadyInLobby',
  'AlreadyInMatch',
  'ServerError',
  'ServerDraining',
  'ServerFull',
]);

/** The sentence for a lobby call that failed with `message` (a hub error carries the refusal code in its text). */
export function lobbyRefusalText(message: string): TextPick {
  const code = REFUSAL_CODES.find((each) => new RegExp(`\\b${each}\\b`).test(message));
  return code ? (m) => m.lobby.refusals[code] : (m) => m.lobby.unknownRefusal;
}
