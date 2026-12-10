// The connection badge of an online match, kept up to date: the server pinged every two seconds, and the badge
// refreshed four times a second with the ping and whether the game waits for the server.
import * as Duration from 'effect/Duration';
import * as Effect from 'effect/Effect';
import * as Schedule from 'effect/Schedule';
import type * as Scope from 'effect/Scope';
import type { LockstepMatch } from '../multiplayer/lockstep-match';
import type { OnlineSession } from '../multiplayer/match-link';
import { OnlineBadge } from '../ui/online-badge';
import type { TextScope } from '../i18n/text-scope';

/** How often the server is pinged for the badge. */
const PING_EVERY = Duration.seconds(2);
/** How often the badge is refreshed; two refreshes in a row held at the gate show "Waiting for server…". */
export const BADGE_EVERY = Duration.millis(250);

export class MatchStatus {
  private ping: number | null = null;

  /** A status shown in `root` once `follow` runs, its text bound in `texts`. */
  public constructor(
    private readonly root: HTMLElement,
    private readonly texts: TextScope,
  ) {}

  /** The last round trip to the server in milliseconds; null before the first. */
  public get pingMs(): number | null {
    return this.ping;
  }

  /** Pings over `online` and shows the badge of `match`, played from `slot`, until the scope closes. */
  public follow(online: OnlineSession, match: LockstepMatch, slot: number): Effect.Effect<void, never, Scope.Scope> {
    return Effect.asVoid(Effect.all([Effect.forkScoped(this.pingForever(online)), Effect.forkScoped(this.badgeForever(match, slot))]));
  }

  private pingForever(online: OnlineSession): Effect.Effect<void> {
    const once = online.ping.pipe(
      Effect.tap((ms) => Effect.sync(() => (this.ping = ms))),
      Effect.ignore,
    );
    return Effect.asVoid(Effect.repeat(once, Schedule.spaced(PING_EVERY)));
  }

  private badgeForever(match: LockstepMatch, slot: number): Effect.Effect<void> {
    const badge = new OnlineBadge(this.root, this.texts);
    let heldFor = 0;
    const refresh = Effect.sync(() => {
      heldFor = match.heldAtGate && !match.stopped ? heldFor + 1 : 0;
      badge.update({ slot, pingMs: this.ping, waiting: heldFor >= 2 });
    });
    return Effect.asVoid(Effect.repeat(refresh, Schedule.spaced(BADGE_EVERY)));
  }
}
