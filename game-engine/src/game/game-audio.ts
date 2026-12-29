// The game's sound: the music starts when the menu is on screen, never before it, or at the player's first click or key
// after that where the browser allows sound only after one. From then on it plays what the world does, the soldiers'
// voices and the music.
import * as Effect from 'effect/Effect';
import type * as Scope from 'effect/Scope';
import { AUDIO_CONFIG } from '../audio/audio-config';
import { type AudioSettingsValue, loadAudioSettings, saveAudioSettings } from '../audio/audio-settings';
import { Ambience } from '../audio/ambience';
import { Mixer } from '../audio/mixer';
import { musicMood } from '../audio/music-mood';
import { MusicPlayer } from '../audio/music-player';
import { SoundBank } from '../audio/sound-bank';
import type { VoiceCue } from '../audio/sound-cue';
import { SoundCues } from '../audio/sound-cues';
import { AMBIENCE_FILE, SFX_FILES, VOICE_FILES } from '../audio/sound-files';
import type { Listener } from '../audio/sound-math';
import { Voices } from '../audio/voices';
import type { Language } from '../i18n/language';
import { darknessAt } from '../sim/daylight';
import { TICKS_PER_SECOND } from '../sim/game-time';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { UnitKind } from '../sim/unit-kind';
import type { World } from '../sim/world';
import type { SoundChoice } from '../ui/sound-control';
import { listen } from './listen';

/** The parts that exist once the menu shows or the player clicked. */
interface Playing {
  readonly context: AudioContext;
  readonly mixer: Mixer;
  readonly music: MusicPlayer;
  readonly ambience: Ambience;
  readonly voices: Voices;
}

/** Every effect, voice and ambience file, decoded up front. */
const DECODED_FILES: readonly string[] = [
  ...Object.values(SFX_FILES).flat(),
  ...Object.values(VOICE_FILES).flatMap((cues) => Object.values(cues).flat()),
  AMBIENCE_FILE,
];

export class GameAudio {
  private settings: AudioSettingsValue;
  private playing: Playing | null = null;
  private readonly cues = new SoundCues();
  /** What is on screen; null while the menu is still loading, when no music may play yet. */
  private scene: 'menu' | 'match' | null = null;

  /** Silent until the menu shows; reads and keeps its settings in `storage`, and speaks in `language()`. */
  public constructor(
    private readonly storage: Storage | null,
    private readonly language: () => Language,
  ) {
    this.settings = loadAudioSettings(storage);
  }

  /** Short brass cadence or low bell through the player's effects bus. */
  public finale(win: boolean): void {
    if (!this.playing) return;
    const { context, mixer } = this.playing;
    const notes = win ? [196, 247, 294, 392, 494, 587, 784] : [98, 196, 294, 397];
    notes.forEach((frequency, index) => {
      const start = context.currentTime + (win ? index * 0.24 : 0);
      const note = context.createOscillator();
      const level = context.createGain();
      note.type = win ? 'triangle' : 'sine';
      note.frequency.value = frequency;
      level.gain.setValueAtTime(0, start);
      level.gain.linearRampToValueAtTime(0.13 / (win ? 1 : index + 1), start + 0.04);
      level.gain.exponentialRampToValueAtTime(0.0001, start + (win ? 2 : 6));
      note.connect(level).connect(mixer.effects);
      note.start(start);
      note.stop(start + 6);
    });
  }

  /** The settings for the sound controls: the current ones, and applying and remembering a change. */
  public get sound(): SoundChoice {
    return {
      current: this.settings,
      change: (settings): void => {
        this.settings = settings;
        saveAudioSettings(this.storage, settings);
        this.playing?.mixer.setVolumes(settings);
      },
    };
  }

  /**
   * Unlocks sound at a click or key, where the browser asks for one, and pauses it while the tab is hidden. Run once at
   * start-up. A touch counts only when it ends, hence `pointerup`.
   */
  public start(): Effect.Effect<void, never, Scope.Scope> {
    return Effect.all([
      listen(window, 'pointerdown', this.unlock),
      listen(window, 'pointerup', this.unlock),
      listen(window, 'keydown', this.unlock),
      listen(document, 'visibilitychange', this.onVisibility),
    ]).pipe(Effect.asVoid);
  }

  /** The menu is on screen: menu music, no ambience, forget the last world. Call when the menu shows, not before. */
  public menu(): void {
    this.scene = 'menu';
    this.cues.dispose();
    const { ambience, context } = this.open();
    ambience.stop();
    if (context.state === 'running') this.startMusic();
  }

  /**
   * Plays what `world` did since the last frame for `listener`, and fits the music. What happens out of `sight` is not
   * heard. Call once per frame of a match.
   */
  public update(world: World, listener: Listener, sight: Sight = ALL_SEEN): void {
    this.scene = 'match';
    const playing = this.playing;
    if (!playing) return;
    for (const event of this.cues.update(world)) {
      if (!event.at || sight.sees(event.at.x, event.at.z)) playing.mixer.play(event, listener);
    }
    const last = this.cues.lastHomeStrikeTick;
    const secondsSinceHomeStrike = last < 0 ? Infinity : (world.tickCount - last) / TICKS_PER_SECOND;
    playing.music.setMood(musicMood({ inMatch: true, raidersAlive: world.raids.raidersAlive, secondsSinceHomeStrike }));
    playing.ambience.start();
    playing.ambience.setDarkness(darknessAt(world.tickCount));
  }

  /** A soldier of `kind` answers `cue` in the player's language. */
  public readonly speak = (kind: UnitKind, cue: VoiceCue): void => {
    this.playing?.voices.speak(kind, cue, this.language());
  };

  /** Builds the audio graph and loads the files, once. Until the browser allows sound, its context stays suspended. */
  private open(): Playing {
    if (this.playing) return this.playing;
    const context = new AudioContext();
    const bank = new SoundBank(context);
    const mixer = new Mixer(context, bank);
    mixer.setVolumes(this.settings);
    const music = new MusicPlayer(context, mixer.music);
    const voices = new Voices((urls) => mixer.playVoice(urls), () => context.currentTime);
    // A browser that allows sound without a click starts a new context by itself, a moment later.
    context.addEventListener('statechange', () => {
      if (context.state === 'running') this.startMusic();
    });
    if (document.hidden) void context.suspend();
    this.playing = { context, mixer, music, ambience: new Ambience(context, bank, mixer.ambience), voices };
    Effect.runFork(bank.load(DECODED_FILES));
    return this.playing;
  }

  /** Starts the music of what is on screen, if anything is; a match then picks its mood every frame. */
  private startMusic(): void {
    if (this.scene) this.playing?.music.setMood(this.scene === 'match' ? 'peace' : 'menu');
  }

  private readonly unlock = (): void => {
    const { context } = this.open();
    if (context.state !== 'suspended' || document.hidden) return;
    // Not every press lets a page play sound (a finger still down does not): wait for one that does.
    if (navigator.userActivation?.hasBeenActive === false) return;
    void context.resume();
    // At once, not when the context reports running: Safari lets a track start only inside the click itself.
    this.startMusic();
  };

  private readonly onVisibility = (): void => {
    const context = this.playing?.context;
    if (!context) return;
    if (document.hidden) void context.suspend();
    else void context.resume();
  };
}

/** How far from the camera's focus sounds carry, for a camera `distance` from it. */
export function hearingRadius(distance: number): number {
  return distance * AUDIO_CONFIG.hearRadiusFactor;
}
