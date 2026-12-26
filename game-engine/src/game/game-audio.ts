// The game's sound: waits for the player's first click or key (browsers allow sound only after one), then builds the
// audio graph and loads the files, and from then on plays what the world does, the soldiers' voices and the music.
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

/** The parts that exist once sound is unlocked. */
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
  private inMatch = false;

  /** Silent until unlocked; reads and keeps its settings in `storage`, and speaks in `language()`. */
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

  /** Waits for the first click or key to unlock sound, and pauses it while the tab is hidden. Run once at start-up. */
  public start(): Effect.Effect<void, never, Scope.Scope> {
    return Effect.all([
      listen(window, 'pointerdown', this.unlock),
      listen(window, 'keydown', this.unlock),
      listen(document, 'visibilitychange', this.onVisibility),
    ]).pipe(Effect.asVoid);
  }

  /** Back on the menu: menu music, no ambience, forget the last world. */
  public menu(): void {
    this.inMatch = false;
    this.cues.dispose();
    this.playing?.ambience.stop();
    this.playing?.music.setMood('menu');
  }

  /**
   * Plays what `world` did since the last frame for `listener`, and fits the music. What happens out of `sight` is not
   * heard. Call once per frame of a match.
   */
  public update(world: World, listener: Listener, sight: Sight = ALL_SEEN): void {
    this.inMatch = true;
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

  private readonly unlock = (): void => {
    if (this.playing) {
      if (this.playing.context.state === 'suspended' && !document.hidden) void this.playing.context.resume();
      return;
    }
    const context = new AudioContext();
    const bank = new SoundBank(context);
    const mixer = new Mixer(context, bank);
    mixer.setVolumes(this.settings);
    const music = new MusicPlayer(context, mixer.music);
    const voices = new Voices((urls) => mixer.playVoice(urls), () => context.currentTime);
    this.playing = { context, mixer, music, ambience: new Ambience(context, bank, mixer.ambience), voices };
    music.setMood(this.inMatch ? 'peace' : 'menu');
    Effect.runFork(bank.load(DECODED_FILES));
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
