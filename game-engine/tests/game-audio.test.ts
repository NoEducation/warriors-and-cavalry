import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Effect from 'effect/Effect';
import * as Fiber from 'effect/Fiber';
import { MUSIC_FILES } from '../src/audio/sound-files';
import { GameAudio } from '../src/game/game-audio';

// Node has no Web Audio and no page, so the browser's side is a stand-in: which tracks were asked to play, and a
// context that starts by itself only when `autoplay` allows it, as browsers decide per site.
let autoplay = false;
let played: string[] = [];

class StandInNode {
  public readonly gain = { value: 0, setTargetAtTime: (): void => {} };
  public readonly frequency = { value: 0, setTargetAtTime: (): void => {} };
  public connect(next: StandInNode): StandInNode {
    return next;
  }
  public disconnect(): void {}
}

class StandInContext extends EventTarget {
  public state = autoplay ? 'running' : 'suspended';
  public readonly currentTime = 0;
  public readonly destination = new StandInNode();
  public createGain = (): StandInNode => new StandInNode();
  public createBiquadFilter = (): StandInNode => new StandInNode();
  public createMediaElementSource = (): StandInNode => new StandInNode();
  public decodeAudioData = (): Promise<never> => Promise.reject(new Error('no decoder'));
  public resume(): Promise<void> {
    this.state = 'running';
    this.dispatchEvent(new Event('statechange'));
    return Promise.resolve();
  }
  public suspend(): Promise<void> {
    this.state = 'suspended';
    return Promise.resolve();
  }
}

class StandInAudio extends EventTarget {
  public loop = false;
  public constructor(private readonly url: string) {
    super();
  }
  public play(): Promise<void> {
    played.push(this.url);
    return Promise.resolve();
  }
  public pause(): void {}
  public removeAttribute(): void {}
}

describe('GameAudio on the way to the menu', () => {
  let page: EventTarget;
  let listening: Fiber.Fiber<unknown, unknown>;

  const open = (): GameAudio => {
    const audio = new GameAudio(null, () => 'en');
    listening = Effect.runFork(Effect.scoped(Effect.andThen(audio.start(), Effect.never)));
    return audio;
  };

  beforeEach(() => {
    autoplay = false;
    played = [];
    page = new EventTarget();
    vi.stubGlobal('window', page);
    vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
    vi.stubGlobal('AudioContext', StandInContext);
    vi.stubGlobal('Audio', StandInAudio);
    vi.stubGlobal('fetch', () => Promise.reject(new Error('no files')));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    Effect.runFork(Fiber.interrupt(listening));
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('stays silent when the player clicks while the menu is still loading, and starts with the menu', () => {
    const audio = open();
    page.dispatchEvent(new Event('pointerdown'));
    expect(played).toEqual([]);
    audio.menu();
    expect(played).toHaveLength(1);
    expect(MUSIC_FILES.menu).toContain(played[0]);
  });

  it('starts with the menu, without a click, where the browser allows it', () => {
    autoplay = true;
    open().menu();
    expect(played).toHaveLength(1);
  });

  it('waits for the first click where the browser wants one, and starts once', () => {
    open().menu();
    expect(played).toEqual([]);
    page.dispatchEvent(new Event('pointerdown'));
    page.dispatchEvent(new Event('pointerup'));
    expect(played).toHaveLength(1);
  });
});
